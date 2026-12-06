import { inverse, matrix, nodeId, number, svgPath, xml } from './figma.mjs';
import { historyStates, onlineNavbarId, onlineTabs, resolveScrollTarget, selectLayout } from './layout.mjs';

const color = ({ r, g, b }) => `rgb(${[r, g, b].map((v) => Math.round(v * 255)).join(' ')})`;
const paintOpacity = (paint) => number((paint.opacity ?? 1) * (paint.color?.a ?? 1));
const visible = (item) => item.visible !== false;
const suffix = (id) => id.replace(':', '-');
const route = (id) => `figma-${suffix(id)}`;
const interactions = (layer) => (layer.prototypeInteractions ?? []).filter((event) => !event.isDeleted);
const glyphKey = (index) => `glyph-${index}`;
const panelId = (id) => `online-${suffix(id)}`;
const tabId = (id) => `online-tab-${suffix(id)}`;
const isOnlineNavbar = (layer) => nodeId(layer.symbolData?.symbolID) === onlineNavbarId;
const blendClasses = { DARKEN: 'darken', LINEAR_BURN: 'linear-burn', SCREEN: 'screen' };

export function renderDesign(design) {
  const { layers, children, archive, blobs } = design;
  const layout = selectLayout(design);
  const { root, rootId, navbarId, modelId, onlinePanelId } = layout;
  const assets = new Map();
  const definitions = new Map();
  const paths = new Map();
  const anchors = new Set();
  let sequence = 0;

  function definition(prefix, content) {
    const id = `${prefix}-${++sequence}`;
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
    const blend = blendClasses[paint.blendMode] ?? '';
    return `<g class="${blend}" clip-path="url(#${shape})"><image width="${width}" height="${height}" href="${imageAsset(paint)}" preserveAspectRatio="${fit}" opacity="${paintOpacity(paint)}" transform="${placement}"/></g>`;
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
    if (!paintOpacity(primary ?? {}) && ![...formatted.values()].some((style) =>
      style.fillPaints?.some((paint) => visible(paint) && paintOpacity(paint)))) return '';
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
    // Grain stays inside the source artwork. Blur and shadows need only a small margin.
    const padding = effects.reduce((total, effect) => {
      if (effect.type === 'GRAIN' || effect.type === 'INNER_SHADOW') return total;
      const offset = effect.type === 'DROP_SHADOW' ? effect.offset : null;
      return total + Math.ceil(1.5 * effect.radius + Math.max(Math.abs(offset?.x ?? 0), Math.abs(offset?.y ?? 0)));
    }, 0);
    const x = number(100 * padding / Math.max(layer.size.x, 1));
    const y = number(100 * padding / Math.max(layer.size.y, 1));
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
      return `<filter id="${id}" x="${-x}%" y="${-y}%" width="${100 + 2 * x}%" height="${100 + 2 * y}%" color-interpolation-filters="sRGB">${steps}</filter>`;
    });
    return `<g filter="url(#${filter})">${content}</g>`;
  }

  function instanceChildren(layer, options, filter) {
    const componentId = nodeId(layer.symbolData.symbolID);
    if (!layers.has(componentId)) throw new Error(`Missing local component: ${layer.name}`);
    const overrides = [...(layer.symbolData.symbolOverrides ?? []),
      ...(layer.derivedSymbolData ?? []), ...(options.overrides ?? [])];
    return renderChildren(layers.get(componentId), { ...options, componentChild: true, overrides }, filter);
  }

  function swapTarget(layer, type) {
    if (!layer) return undefined;
    const eventAction = (node) => interactions(node).filter((event) => event.event?.interactionType === type)
      .flatMap((event) => event.actions).find((action) => action.navigationType === 'SWAP_STATE');
    const action = eventAction(layer) ?? (children.get(nodeId(layer.guid)) ?? []).map(eventAction).find(Boolean);
    return layers.get(nodeId(action?.transitionNodeID));
  }

  function variantArt(component, phase, options) {
    return `<g data-visual="${phase}">${renderChildren(component, {
      ...options, componentChild: true, overrides: [],
    })}</g>`;
  }

  function controlArt(layer, options) {
    const base = layers.get(nodeId(layer.symbolData?.symbolID));
    const hover = swapTarget(layer, 'ON_HOVER') ?? swapTarget(base, 'ON_HOVER');
    const pressed = swapTarget(hover, 'ON_PRESS');
    if (!hover || !pressed) throw new Error(`Missing control states: ${layer.name}`);
    const normal = `<g data-visual="base">${instanceChildren(layer, options)}</g>`;
    return normal + variantArt(hover, 'hover', options) + variantArt(pressed, 'pressed', options);
  }

  function historyArt(layer, options, [collapsedId, collapsedHoverId]) {
    const expandedHover = swapTarget(layer, 'ON_HOVER');
    const compact = layers.get(collapsedId);
    const compactHover = layers.get(collapsedHoverId);
    if (!expandedHover || !compact || !compactHover) throw new Error(`Missing history states: ${layer.name}`);
    const bodyId = `history-${suffix(nodeId(layer.guid))}`;
    const component = layers.get(nodeId(layer.symbolData.symbolID));
    const heading = (children.get(nodeId(component.guid)) ?? [])
      .filter((child) => child.type === 'FRAME')
      .flatMap((child) => children.get(nodeId(child.guid)) ?? [])
      .find((child) => child.type === 'TEXT')?.textData.characters;
    return `<g data-history="" data-expanded="true">
      <g id="${bodyId}" data-history-expanded="">
        <rect width="${layer.size.x}" height="${layer.size.y}" fill="transparent" aria-hidden="true"/>
        <g data-visual="base">${instanceChildren(layer, options)}</g>
        ${variantArt(expandedHover, 'hover', options)}
      </g>
      <g data-history-collapsed="" aria-hidden="true">
        ${variantArt(compact, 'base', options)}
        ${variantArt(compactHover, 'hover', options)}
      </g>
      <g data-history-button="" role="button" tabindex="0" aria-controls="${bodyId}"
        aria-label="${xml(heading ?? layer.name)}" aria-expanded="true">
        <rect width="${compact.size.x}" height="${compact.size.y}" fill="transparent"/>
      </g>
    </g>`;
  }

  function onlineVariants(layer, options) {
    const selected = nodeId(layer.symbolData.symbolID);
    const panelContents = (child) => !isOnlineNavbar(child);
    const panels = [...onlineTabs.values()].map((id) => {
      const component = layers.get(id);
      const active = id === selected;
      const contents = active ? instanceChildren(layer, options, panelContents)
        : renderChildren(component, { ...options, componentChild: true, overrides: [] }, panelContents);
      return `<g id="${panelId(id)}" role="tabpanel" aria-labelledby="${tabId(id)}"
        data-panel-state="${id}"${active ? '' : ' hidden=""'}>${contents}</g>`;
    }).join('');
    const nav = instanceChildren(layer, { ...options, activePanel: selected }, isOnlineNavbar);
    return panels + nav;
  }

  function renderChildren(layer, options = {}, filter = () => true) {
    return (children.get(nodeId(layer.guid)) ?? []).filter(filter).map((child) => {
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
    const component = layers.get(nodeId(layer.symbolData?.symbolID)) ?? layer;
    const child = (children.get(nodeId(component.guid)) ?? []).find((item) => item.type === 'TEXT');
    return (child?.textData.characters ?? layer.textData?.characters ?? layer.name).replace(/\s+/g, ' ').trim();
  }

  function renderLayer(layer, options = {}) {
    if (!visible(layer) || !layer.size || layer.opacity === 0) return '';
    const id = nodeId(layer.guid);
    const action = interactions(layer).flatMap((event) => event.actions)
      .find((item) => item.navigationType === 'SCROLL_TO');
    const componentId = nodeId(layer.symbolData?.symbolID);
    const history = historyStates.get(id);
    const tab = options.activePanel && onlineTabs.get(id);
    const navigationLink = action && componentId;
    const hitArea = `<rect width="${layer.size.x}" height="${layer.size.y}" fill="transparent" aria-hidden="true"/>`;
    let attributes = options.componentChild ? '' : ` data-figma-node="${id}"`;
    const blend = blendClasses[layer.blendMode];
    if (blend) attributes += ` class="${blend}"`;
    let contents;
    if (id === modelId) {
      contents = renderModel(layer);
    } else if (layer.type === 'TEXT') {
      contents = renderText(layer);
    } else {
      const fills = renderPaints(layer, layer.fillPaints, layer.fillGeometry);
      const strokes = renderPaints(layer, layer.strokePaints, layer.strokeGeometry);
      let inner;
      if (layer.type !== 'INSTANCE') {
        inner = renderChildren(layer, options);
      } else if (id === onlinePanelId) {
        attributes += ' data-panel=""';
        inner = onlineVariants(layer, options);
      } else if (history) {
        inner = historyArt(layer, options, history);
      } else if (tab || navigationLink) {
        inner = controlArt(layer, options);
      } else {
        inner = instanceChildren(layer, options);
      }
      if (componentId === onlineNavbarId && options.activePanel) {
        attributes += ' role="tablist" aria-label="Онлайн-сервисы"';
      }
      if (inner && layer.frameMaskDisabled === false && layer.size.x > 0 && layer.size.y > 0) {
        const clip = definition('frame', (name) => `<clipPath id="${name}"><rect width="${layer.size.x}" height="${layer.size.y}" rx="${layer.cornerRadius ?? 0}"/></clipPath>`);
        contents = `<g clip-path="url(#${clip})">${fills}${inner}</g>${strokes}`;
      } else {
        contents = fills + inner + strokes;
      }
    }
    if (action) {
      const target = resolveScrollTarget(layout, layers, id, nodeId(action.transitionNodeID));
      anchors.add(target);
      contents = `<a href="#${route(target)}" aria-label="${xml(buttonLabel(layer))}"${navigationLink ? ' data-visual-control=""' : ''}>${hitArea}${contents}</a>`;
    }
    if (tab) {
      const selected = tab === options.activePanel;
      attributes += ` id="${tabId(tab)}" role="tab" data-visual-control="" data-panel-target="${tab}"
        aria-selected="${selected}" aria-controls="${panelId(tab)}"
        aria-label="${xml(buttonLabel(layer))}" tabindex="${selected ? 0 : -1}"`;
      contents = hitArea + contents;
    }
    return `<g${attributes} transform="${matrix(layer.transform)}" opacity="${number(layer.opacity ?? 1)}">${withEffects(layer, contents)}</g>`;
  }

  function renderModel(layer) {
    return `<foreignObject width="${layer.size.x}" height="${layer.size.y}">
      <div xmlns="http://www.w3.org/1999/xhtml" class="model-slot">
        <model-viewer id="console3d" src="./assets/models/nintendo-3ds/Nintendo3DS_CleanInteractive.glb"
          alt="Интерактивная модель Nintendo 3DS" camera-controls="" disable-pan=""
          camera-orbit="-32deg 65deg auto" camera-target="0m 0.032m 0m" field-of-view="32deg"
          min-field-of-view="18deg" max-field-of-view="48deg" rotation-per-second="8deg"
          auto-rotate-delay="3000" exposure="0.65" shadow-intensity="0.7"
          interaction-prompt="none" loading="lazy" touch-action="pan-y"></model-viewer>
        <p data-model-status="" role="status" hidden="">Не удалось загрузить 3D-модель.</p>
      </div>
    </foreignObject>`;
  }

  const navbar = layers.get(navbarId);
  const stickyNavbar = navbar?.scrollBehavior === 'STICKY_SCROLLS';
  const artwork = (children.get(rootId) ?? [])
    .filter((layer) => !stickyNavbar || nodeId(layer.guid) !== navbarId)
    .map((layer) => renderLayer(layer)).join('\n');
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
  return { artwork, anchorMarkup, assets, toolbar, defs: [...definitions.values()].join('\n'), width: root.size.x, height: layout.height };
}
