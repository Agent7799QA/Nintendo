import { inverse, matrix, nodeId, number, svgPath, xml } from './figma.mjs';
import { selectLayout, transformedBounds, resolveScrollTarget } from './layout.mjs';

const color = ({ r, g, b }) => `rgb(${[r, g, b].map((v) => Math.round(v * 255)).join(' ')})`;
const paintOpacity = (paint) => number((paint.opacity ?? 1) * (paint.color?.a ?? 1));
const visible = (item) => item.visible !== false;
const suffix = (id) => id.replace(':', '-');
const route = (id) => `figma-${suffix(id)}`;
const interactions = (layer) => (layer.prototypeInteractions ?? []).filter((event) => !event.isDeleted);

export function renderDesign(design, { technicalDesign, technicalOnly = false, placement } = {}) {
  const { layers, children, archive, blobs } = design;
  const layout = selectLayout(design);
  const { root, rootId, navbarId, modelId, onlinePanelId } = layout;
  if (technicalOnly && (layout.original || !placement)) throw new Error('Expected the previous Development technical frame and target placement.');
  const namespace = technicalOnly ? 'technical-' : '';
  const glyphKey = (index) => `${namespace}glyph-${index}`;
  const assets = new Map();
  const definitions = new Map();
  const paths = new Map();
  const anchors = new Set();
  let sequence = 0;

  function definition(prefix, content) {
    const id = `${namespace}${prefix}-${++sequence}`;
    definitions.set(id, content(id));
    return id;
  }

  function path(index) {
    if (!paths.has(index)) paths.set(index, svgPath(blobs[index].bytes));
    return paths.get(index);
  }

  function renderGeometry(geometry, attributes = '') {
    return (geometry ?? []).map(({ commandsBlob, windingRule }) =>
      `<path d="${path(commandsBlob)}" fill-rule="${windingRule === 'EVENODD' ? 'evenodd' : 'nonzero'}" ${attributes}/>`).join('');
  }

  function imageAsset(paint) {
    const hash = Buffer.from(paint.image.hash).toString('hex');
    const data = archive[`images/${hash}`];
    if (!data?.length) throw new Error(`Figma image is missing: ${hash}`);
    const header = Buffer.from(data.subarray(0, 12));
    let extension;
    if (header.subarray(0, 4).toString('hex') === '89504e47') extension = 'png';
    if (header.subarray(0, 3).toString('hex') === 'ffd8ff') extension = 'jpg';
    if (header.toString('ascii', 8, 12) === 'WEBP') extension = 'webp';
    if (header.toString('ascii', 0, 3) === 'GIF') extension = 'gif';
    if (!extension) throw new Error(`Unsupported Figma image format: ${hash}`);
    const url = `assets/figma/${hash}.${extension}`;
    assets.set(url, data);
    return url;
  }

  function imagePaint(layer, paint, geometry) {
    const { x: width, y: height } = layer.size;
    if (width <= 0 || height <= 0 || !geometry?.length) return '';
    const shape = definition('picture', (id) => `<clipPath id="${id}">${renderGeometry(geometry)}</clipPath>`);
    const mode = paint.imageScaleMode;
    const fit = mode === 'FIT' ? 'xMidYMid meet' : mode === 'FILL' ? 'xMidYMid slice' : 'none';
    const placement = mode === 'STRETCH' && paint.transform
      ? `scale(${width} ${height}) ${matrix(inverse(paint.transform))} scale(${1 / width} ${1 / height})`
      : '';
    if (!['FIT', 'FILL', 'STRETCH'].includes(mode)) {
      throw new Error(`Unsupported image mode ${mode}: ${layer.name}`);
    }
    const blend = paint.blendMode === 'DARKEN' ? ' class="darken"' : '';
    return `<g${blend} clip-path="url(#${shape})"><image width="${width}" height="${height}" href="${imageAsset(paint)}" preserveAspectRatio="${fit}" opacity="${paintOpacity(paint)}" transform="${placement}"/></g>`;
  }

  function renderPaints(layer, paints, geometry) {
    return (paints ?? []).filter(visible).map((paint) => {
      if (paint.type === 'IMAGE') return imagePaint(layer, paint, geometry);
      let fill;
      if (paint.type === 'SOLID') fill = color(paint.color);
      else if (paint.type === 'GRADIENT_LINEAR' || paint.type === 'GRADIENT_RADIAL') {
        const radial = paint.type === 'GRADIENT_RADIAL';
        const tag = radial ? 'radialGradient' : 'linearGradient';
        const coordinates = radial ? 'cx="0.5" cy="0.5" r="0.5"' : 'x1="0" y1="0.5" x2="1" y2="0.5"';
        const gradient = definition('gradient', (id) =>
          `<${tag} id="${id}" ${coordinates} gradientTransform="${matrix(inverse(paint.transform))}">${paint.stops.map((stop) =>
            `<stop offset="${number(stop.position)}" stop-color="${color(stop.color)}" stop-opacity="${number(stop.color.a ?? 1)}"/>`).join('')}</${tag}>`);
        fill = `url(#${gradient})`;
      } else throw new Error(`Unsupported paint ${paint.type}: ${layer.name}`);
      return renderGeometry(geometry, `fill="${fill}" opacity="${paintOpacity(paint)}"`);
    }).join('');
  }

  function renderText(layer) {
    const { characters, characterStyleIDs, styleOverrideTable } = layer.textData;
    const { glyphs, baselines } = layer.derivedTextData;
    const formatted = new Map((styleOverrideTable ?? []).map((style) => [style.styleID, style]));
    const primary = layer.fillPaints?.find(visible);
    const marks = glyphs.map(({ commandsBlob, position, fontSize, firstCharacter, rotation }) => {
      const id = glyphKey(commandsBlob);
      const outline = path(commandsBlob);
      if (!outline) return '';
      if (!definitions.has(id)) definitions.set(id, `<path id="${id}" d="${outline}"/>`);
      const style = formatted.get(characterStyleIDs?.[firstCharacter]);
      const paint = style?.fillPaints?.find(visible) ?? primary;
      const fill = paint?.color ? color(paint.color) : 'black';
      const rotate = rotation ? `rotate(${number(rotation * 180 / Math.PI)}) ` : '';
      return `<use href="#${id}" fill="${fill}" opacity="${paint ? paintOpacity(paint) : 1}" transform="translate(${number(position.x)} ${number(position.y)}) ${rotate}scale(${number(fontSize)} ${number(-fontSize)})"/>`;
    }).join('');

    const copy = baselines.map(({ position, width, firstCharacter, endCharacter }) => {
      const line = characters.slice(firstCharacter, endCharacter);
      if (!line || width <= 0) return '';
      return `<text x="${number(position.x)}" y="${number(position.y)}" textLength="${number(width)}" lengthAdjust="spacingAndGlyphs">${xml(line)}</text>`;
    }).join('');
    return `<g aria-hidden="true" pointer-events="none">${marks}</g><g class="selectable-copy" xml:space="preserve" font-size="${layer.fontSize}" font-weight="${layer.fontName.style === 'Bold' ? 700 : 400}">${copy}</g>`;
  }

  function withEffects(layer, content) {
    const effects = layer.effects?.filter(visible) ?? [];
    if (!effects.length || !content) return content;
    const filter = definition('effect', (id) => {
      const steps = effects.map((effect, index) => {
        const input = index ? `effect${index - 1}` : 'SourceGraphic';
        const result = `effect${index}`;
        const blur = number(effect.radius / 2);
        if (effect.type === 'FOREGROUND_BLUR') {
          return `<feGaussianBlur in="${input}" stdDeviation="${blur}" result="${result}"/>`;
        }
        if (effect.type === 'GRAIN') {
          const strength = effect.color?.a ?? 0.15;
          return `<feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="3" seed="12" result="grain"/><feColorMatrix in="grain" type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 ${strength} 0 0 0" result="softGrain"/><feComposite in="softGrain" in2="${input}" operator="in" result="clippedGrain"/><feBlend in="${input}" in2="clippedGrain" mode="multiply" result="${result}"/>`;
        }
        const { x, y } = effect.offset;
        const fill = color(effect.color);
        const alpha = number(effect.color.a ?? 1);
        if (effect.type === 'DROP_SHADOW') {
          return `<feDropShadow in="${input}" dx="${x}" dy="${y}" stdDeviation="${blur}" flood-color="${fill}" flood-opacity="${alpha}" result="${result}"/>`;
        }
        if (effect.type !== 'INNER_SHADOW') throw new Error(`Unsupported effect ${effect.type}`);
        return `<feOffset in="SourceAlpha" dx="${x}" dy="${y}"/><feGaussianBlur stdDeviation="${blur}" result="shadowBlur"/><feComposite in="SourceAlpha" in2="shadowBlur" operator="out" result="shadowMask"/><feFlood flood-color="${fill}" flood-opacity="${alpha}"/><feComposite in2="shadowMask" operator="in"/><feComposite in2="${input}" operator="over" result="${result}"/>`;
      }).join('');
      return `<filter id="${id}" x="-100%" y="-100%" width="300%" height="300%" color-interpolation-filters="sRGB">${steps}</filter>`;
    });
    return `<g filter="url(#${filter})">${content}</g>`;
  }

  function instanceChildren(layer, options) {
    const componentId = nodeId(layer.symbolData.symbolID);
    if (!layers.has(componentId)) throw new Error(`Missing local component: ${layer.name}`);
    const symbolOverrides = layer.symbolData.symbolOverrides ?? [];
    const derivedOverrides = layer.derivedSymbolData ?? [];

    const overrides = [...(options.overrides ?? []), ...symbolOverrides, ...derivedOverrides];
    return renderChildren(layers.get(componentId), {
      ...options, componentChild: true, overrides, componentLabel: buttonLabel(layer),
    });
  }

  function variantSet(layer, options) {
    const defaultId = nodeId(layer.symbolData.symbolID);
    const reachable = new Map([[defaultId, layers.get(defaultId)]]);
    const states = new Map();
    const queue = [defaultId];
    while (queue.length) {
      const id = queue.pop();
      const component = reachable.get(id);
      if (!component) throw new Error(`Missing variant ${id}`);
      const events = interactions(id === defaultId ? layer : component);
      const transitions = {};
      for (const event of events) {
        const action = event.actions.find((item) => item.navigationType === 'SWAP_STATE');
        if (!action || !sameComponentSet(id, nodeId(action.transitionNodeID))) continue;
        const target = nodeId(action.transitionNodeID);
        transitions[event.event?.interactionType] = target;
        if (!reachable.has(target)) {
          reachable.set(target, layers.get(target));
          queue.push(target);
        }
      }
      states.set(id, transitions);
    }
    const markup = [...reachable].map(([id, component]) => {
      const state = states.get(id);
      const contents = id === defaultId ? instanceChildren(layer, options)
        : renderChildren(component, { ...options, componentChild: true, overrides: [] });
      return `<g data-state="${id}"${id === defaultId ? '' : ' hidden=""'} data-hover="${state.ON_HOVER ?? ''}" data-click="${state.ON_CLICK ?? ''}">${contents}</g>`;
    }).join('');
    return markup;
  }

  function sameComponentSet(left, right) {
    const a = layers.get(left)?.parentIndex?.guid;
    const b = layers.get(right)?.parentIndex?.guid;
    return a && b && nodeId(a) === nodeId(b);
  }

  function onlineVariants(layer, options) {
    const selected = layers.get(nodeId(layer.symbolData.symbolID));
    const componentSet = children.get(nodeId(selected.parentIndex.guid)).filter((component) => component.type === 'SYMBOL');
    const panelTargets = new Set(componentSet.map((component) => nodeId(component.guid)));
    const panelOptions = { ...options, panelTargets };
    return componentSet.map((component) => {
      const selectedState = component === selected;
      const contents = selectedState ? instanceChildren(layer, panelOptions)
        : renderChildren(component, { ...panelOptions, componentChild: true, overrides: [] });
      return `<g data-panel-state="${nodeId(component.guid)}"${selectedState ? '' : ' hidden=""'}>${contents}</g>`;
    }).join('');
  }

  function renderChildren(layer, options = {}) {
    return (children.get(nodeId(layer.guid)) ?? []).map((child) => {
      const key = nodeId(child.overrideKey ?? child.guid);
      const matching = (options.overrides ?? [])
        .filter(({ guidPath }) => nodeId(guidPath.guids[0]) === key);
      const properties = matching.filter(({ guidPath }) => guidPath.guids.length === 1)
        .map(({ guidPath, ...override }) => override);
      const descendants = matching.filter(({ guidPath }) => guidPath.guids.length > 1)
        .map(({ guidPath, ...override }) => ({ ...override, guidPath: { guids: guidPath.guids.slice(1) } }));
      return renderLayer(Object.assign({}, child, ...properties), { ...options, overrides: descendants });
    }).join('\n');
  }

  function buttonLabel(layer) {
    const historyLabel = layout.historyPoints.get(nodeId(layer.guid));
    if (historyLabel) return historyLabel;
    const component = layers.get(nodeId(layer.symbolData?.symbolID)) ?? layer;
    const child = (children.get(nodeId(component.guid)) ?? []).find((item) => item.type === 'TEXT');
    return (child?.textData.characters ?? layer.textData?.characters ?? layer.name).replace(/\s+/g, ' ').trim();
  }

  function renderLayer(layer, options = {}) {
    if (!visible(layer) || !layer.size || layer.opacity === 0) return '';
    const id = nodeId(layer.guid);
    if (layout.original && id === layout.placeholderId) return '';
    if (technicalOnly) {
      const lower = ['2008:75', '2008:76', '2008:77', '2008:78', '2008:83', '2008:84', '2008:85', '2008:86'];
      if (lower.includes(id)) layer = { ...layer, transform: { ...layer.transform, m12: layer.transform.m12 - 70 } };
      if (id === '2008:87') {
        const baseline = layer.derivedTextData?.baselines?.[0];
        const center = baseline ? baseline.position.x + baseline.width / 2 : layer.size.x / 2;
        layer = { ...layer, transform: { ...layer.transform, m02: 960 - center, m12: 810 } };
      }
    }
    const optionsMarkup = options.componentChild ? '' : ` data-figma-node="${id}"`;
    const action = interactions(layer).flatMap((event) => event.actions)
      .find((item) => item.navigationType === 'SCROLL_TO');
    const componentId = nodeId(layer.symbolData?.symbolID);
    const ownVariant = componentId && interactions(layer).flatMap((event) => event.actions).some((item) =>
      item.navigationType === 'SWAP_STATE' && sameComponentSet(componentId, nodeId(item.transitionNodeID)));
    // WEB-002: two Original tab overrides specify a destination but omit the trigger.
    // Restore a click only for a swap to a known state of this online panel.
    const clickSwap = (events) => events.filter((event) => !event.isDeleted)
      .flatMap((event) => (event.actions ?? []).filter((item) => event.event?.interactionType === 'ON_CLICK' ||
        (event.event?.interactionType == null && options.panelTargets?.has(nodeId(item.transitionNodeID)))))
      .find((item) => item.navigationType === 'SWAP_STATE' && !sameComponentSet(
        componentId, nodeId(item.transitionNodeID)));
    const nestedClick = ownVariant && (options.overrides ?? []).flatMap((item) => item.prototypeInteractions ?? []);
    const delegatedSwap = nestedClick && clickSwap(nestedClick);
    const swap = options.suppressPanelTarget ? undefined : clickSwap(interactions(layer)) ?? delegatedSwap;
    let contents = '';
    if (layer.type === 'TEXT') {
      contents = renderText(layer);
    } else {
      const fills = renderPaints(layer, layer.fillPaints, layer.fillGeometry);
      const strokes = renderPaints(layer, layer.strokePaints, layer.strokeGeometry);
      let inner = '';
      if (layer.type === 'INSTANCE') {
        if (id === onlinePanelId) inner = onlineVariants(layer, options);
        else if (ownVariant) inner = variantSet(layer, {
          ...options, suppressPanelTarget: options.suppressPanelTarget || Boolean(delegatedSwap),
        });
        else inner = instanceChildren(layer, options);
      } else inner = renderChildren(layer, options);
      if (inner && layer.frameMaskDisabled === false && layer.size.x > 0 && layer.size.y > 0) {
        const clip = definition('frame', (name) => `<clipPath id="${name}"><rect width="${layer.size.x}" height="${layer.size.y}" rx="${layer.cornerRadius ?? 0}"/></clipPath>`);
        contents = `<g clip-path="url(#${clip})">${fills}${inner}</g>${strokes}`;
      } else {
        contents = fills + inner + strokes;
      }
      if (id === modelId && !layout.original) {
        if (technicalOnly) {
          // Preserve the old poster without distortion, cropped by 40 px at each vertical edge.
          contents = `<g class="model-fallback"><svg width="780" height="620" viewBox="0 40 780 620" overflow="hidden">${contents}</svg></g>` +
            renderModel({ size: { x: 780, y: 620 } }, false, true);
        } else contents += renderModel(layer);
      }
    }
    if (action) {
      const target = resolveScrollTarget(layout, layers, id, nodeId(action.transitionNodeID));
      anchors.add(target);
      contents = `<a href="#${route(target)}"><rect width="${layer.size.x}" height="${layer.size.y}" fill="transparent"/>${contents}</a>`;
    }
    let attributes = '';
    if (swap || ownVariant) {
      const clickable = nodeId(swap?.transitionNodeID);
      const historyPoint = layout.historyPoints.has(id);
      const size = historyPoint ? { x: 65, y: 72 } : layer.size;
      const label = layer.type === 'ROUNDED_RECTANGLE' ? options.componentLabel : buttonLabel(layer);
      attributes = ` class="variant"${historyPoint || swap ? ` role="button" tabindex="0" aria-label="${xml(label ?? layer.name)}"` : ''}${historyPoint ? ` aria-expanded="${layer.size.x > 65}" data-expanded-initial="${layer.size.x > 65}"` : ''}${ownVariant ? ` data-initial="${componentId}"` : ''}${clickable ? ` data-panel-target="${clickable}"` : ''}`;
      contents = `<rect width="${size.x}" height="${size.y}" fill="transparent" aria-hidden="true"/>${contents}`;
    }
    if (id === onlinePanelId) attributes += ' data-panel=""';
    if (layer.blendMode === 'LINEAR_BURN') attributes += ' class="linear-burn"';
    const rendered = `<g${optionsMarkup}${attributes} transform="${matrix(layer.transform)}" opacity="${number(layer.opacity ?? 1)}">${withEffects(layer, contents)}</g>`;
    if (layout.original && id === modelId) {
      const bounds = transformedBounds(layer);
      return `<g class="model-fallback">${rendered}</g><g transform="translate(${number(bounds.x)} ${number(bounds.y)})">${renderModel({ size: { x: bounds.width, y: bounds.height } }, true)}</g>`;
    }
    return rendered;
  }

  function renderModel(layer, original = false, technical = false) {
    return `<foreignObject width="${layer.size.x}" height="${layer.size.y}">
      <div xmlns="http://www.w3.org/1999/xhtml" class="model-slot${original ? ' model-slot--original' : technical ? ' model-slot--technical' : ''}">
        <model-viewer id="console3d" src="./assets/models/nintendo-3ds/Nintendo3DS_CleanInteractive.glb"
          alt="Интерактивная модель Nintendo 3DS" camera-controls="" disable-pan=""
          camera-orbit="-32deg 65deg auto" camera-target="0m 0.032m 0m" field-of-view="${technical ? 28.5 : 32}deg"
          min-field-of-view="18deg" max-field-of-view="48deg" rotation-per-second="8deg"
          auto-rotate-delay="3000" exposure="0.65" shadow-intensity="0.7"
          interaction-prompt="none" loading="lazy"></model-viewer>
      </div>
    </foreignObject>`;
  }

  if (technicalOnly) {
    const section = layers.get('64:155');
    if (section.name !== 'тех строение' || section.size.x !== placement.size.x || section.size.y !== placement.size.y) {
      throw new Error('Technical frame geometry does not match the Original slot.');
    }
    const requiredCards = [
      ['2008:73', 'Верхний экран'], ['2008:77', 'Circle Pad'],
      ['2008:81', 'Регулятор 3D'], ['2008:85', 'Нижний экран'],
    ];
    for (const [id, label] of requiredCards) {
      const card = layers.get(id);
      if (card?.name !== label || card.textData?.characters !== label || !visible(card) ||
          nodeId(card.parentIndex?.guid) !== '64:155') {
        throw new Error(`Missing previous technical card: ${label}`);
      }
    }
    const artwork = renderLayer({ ...section, transform: placement.transform });
    if (anchors.size) throw new Error('Unexpected external navigation in the previous technical section.');
    return { artwork, assets, defs: [...definitions.values()].join('\n') };
  }
  let replacement;
  if (technicalDesign) {
    if (!layout.original) throw new Error('The combined build requires Original as the primary source.');
    const target = layers.get('64:155');
    replacement = renderDesign(technicalDesign, { technicalOnly: true, placement: target });
  }
  const navbar = layers.get(navbarId);
  const stickyNavbar = navbar?.scrollBehavior === 'STICKY_SCROLLS';
  let artwork = (children.get(rootId) ?? [])
    .filter((layer) => !stickyNavbar || nodeId(layer.guid) !== navbarId)
    .map((layer) => replacement && nodeId(layer.guid) === '64:155' ? replacement.artwork : renderLayer(layer)).join('\n');
  if (replacement) for (const [path, bytes] of replacement.assets) assets.set(path, bytes);
  if (layout.footer) {
    const clip = definition('desktop', (id) => `<clipPath id="${id}"><rect width="${root.size.x}" height="${root.size.y}"/></clipPath>`);
    artwork = `<g clip-path="url(#${clip})">${artwork}</g>` + renderLayer({
      ...layout.footer, transform: { m00: 1, m01: 0, m02: 0, m10: 0, m11: 1, m12: root.size.y },
    });
  }
  const toolbar = stickyNavbar ? {
    artwork: renderLayer(navbar),
    height: navbar.size.y,
  } : undefined;
  const anchorMarkup = [...anchors].map((id) => {
    let layer = layers.get(id);
    let offset = 0;
    while (layer && nodeId(layer.guid) !== rootId) {
      offset += layer.transform.m12;
      layer = layers.get(nodeId(layer.parentIndex.guid));
    }
    if (!layer) throw new Error(`Navigation target outside desktop: ${id}`);
    return `<span id="${route(id)}" class="section-anchor" style="top:${number(offset / layout.height * 100)}%" tabindex="-1"></span>`;
  }).join('');
  return { artwork, anchorMarkup, assets, toolbar, defs: [...definitions.values()].join('\n') + (replacement?.defs ?? ''), width: root.size.x, height: layout.height };
}
