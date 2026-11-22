/* Nintendo 3DS local Figma content integrator.
 * Runs inside the official Figma Plugin API; no Figma MCP dependency.
 * WARNING: design updates are only permitted in the Development file.
 */
const TARGET_FILE_KEY = "JhR9nG7WtwFf4X34EdBsQt";
const ORIGINAL_FILE_KEY = "or24v6XvbkDh57DH6E1jqi";
const EXPECTED_MAIN_NAME = "Frame 1";
const EXPECTED_MAIN_WIDTH = 1920;
const PREFIX = "RESTORE | ";

const RGB = {
  white: { r: 1, g: 1, b: 1 },
  pearl: { r: 0.96, g: 0.981, b: 0.987 },
  aqua: { r: 0.065, g: 0.60, b: 0.73 },
  dark: { r: 0.11, g: 0.16, b: 0.20 },
  soft: { r: 0.34, g: 0.40, b: 0.44 },
  line: { r: 0.84, g: 0.88, b: 0.91 },
};

figma.showUI(__html__, { width: 530, height: 640, themeColors: true });

function findMain() {
  const nodes = figma.currentPage.children.filter(
    (n) => n.type === "FRAME" && n.name === EXPECTED_MAIN_NAME
      && Math.abs(n.width - EXPECTED_MAIN_WIDTH) < 1 && n.height > 10000
  );
  if (nodes.length !== 1) throw new Error("Expected one 1920px 'Frame 1' landing-page frame; found " + nodes.length);
  return nodes[0];
}

function assertSafeTarget(plan) {
  const key = figma.fileKey || null;
  if (key === ORIGINAL_FILE_KEY) throw new Error("REFUSED: original Figma file detected.");
  if (key && key !== TARGET_FILE_KEY) throw new Error("REFUSED: wrong Figma file: " + key);
  if (!plan || plan.schemaVersion !== 1 || !Array.isArray(plan.sections)) {
    throw new Error("Invalid content plan. Expected schemaVersion=1 and sections[].");
  }
  if (plan.targetFileKey !== TARGET_FILE_KEY) throw new Error("Content JSON is not intended for this Development file.");
  const ids = new Set();
  for (const section of plan.sections) {
    if (!section || typeof section.id !== "string" || !/^[a-z0-9-]+$/.test(section.id)) throw new Error("Invalid section ID.");
    if (ids.has(section.id)) throw new Error("Duplicate section ID: " + section.id);
    ids.add(section.id);
    if (!["story", "specs", "games", "timeline"].includes(section.kind)) throw new Error("Unknown section kind: " + section.kind);
    if (typeof section.anchorName !== "string" || !section.anchorName) throw new Error("Missing section anchorName.");
    if (typeof section.title !== "string" || !section.title.trim()) throw new Error("Missing section title.");
    if (!Number.isFinite(section.height) || section.height < 450 || section.height > 2800) throw new Error("Unexpected section height.");
  }
}


function assertDevelopmentSignature(main) {
  // Desktop Figma may not expose figma.fileKey. The original does not
  // contain either section: both were added exclusively to Development.
  const developmentOnlyNames = [
    "Как работает 3D — процессная инфографика",
    "Наследие и влияние — интегрированная секция",
  ];
  const missing = developmentOnlyNames.filter((name) => !main.children.some((n) => n.name === name));
  if (missing.length) {
    throw new Error(
      "REFUSED: Development-only frame signature is absent: " + missing.join(", ") +
      ". Do not attempt integration in the original or another copy."
    );
  }
}

function analyze(plan) {
  assertSafeTarget(plan);
  const main = findMain();
  assertDevelopmentSignature(main);
  const items = plan.sections.map((s) => {
    const tag = PREFIX + s.id;
    const exists = main.children.some((n) => n.name === tag);
    const anchors = main.children.filter((n) => n.name === s.anchorName);
    return {
      id: s.id,
      title: s.title,
      alreadyIntegrated: exists,
      anchorName: s.anchorName,
      anchorCount: anchors.length,
      proposedHeight: s.height,
    };
  });
  const errors = items.filter((x) => !x.alreadyIntegrated && x.anchorCount !== 1);
  return {
    fileKey: figma.fileKey || "(not exposed by editor)",
    frameName: main.name,
    frameWidth: main.width,
    frameHeight: main.height,
    items,
    errors,
    inserts: items.filter((i) => !i.alreadyIntegrated).length,
    totalAddedHeight: items.filter((i) => !i.alreadyIntegrated).reduce((a, i) => a + i.proposedHeight, 0),
  };
}

async function prepareFonts() {
  await Promise.all([
    figma.loadFontAsync({ family: "Inter", style: "Regular" }),
    figma.loadFontAsync({ family: "Inter", style: "Bold" }),
  ]);
}

function addRect(parent, name, x, y, w, h, color, radius = 0) {
  const node = figma.createRectangle();
  parent.appendChild(node);
  node.name = name;
  node.resize(w, h);
  node.x = x;
  node.y = y;
  node.cornerRadius = radius;
  node.fills = [{ type: "SOLID", color }];
  return node;
}

function addText(parent, content, x, y, w, size = 24, bold = false, color = RGB.dark) {
  const node = figma.createText();
  parent.appendChild(node);
  node.fontName = { family: "Inter", style: bold ? "Bold" : "Regular" };
  node.fontSize = size;
  node.fills = [{ type: "SOLID", color }];
  node.characters = String(content || "");
  node.resize(w, 50);
  node.textAutoResize = "HEIGHT";
  node.x = x;
  node.y = y;
  return node;
}

function card(parent, name, x, y, w, h) {
  const frame = figma.createFrame();
  parent.appendChild(frame);
  frame.name = name;
  frame.resize(w, h);
  frame.x = x;
  frame.y = y;
  frame.cornerRadius = 22;
  frame.fills = [{ type: "SOLID", color: RGB.pearl }];
  frame.clipsContent = false;
  return frame;
}

function createStory(parent, data) {
  const lead = addText(parent, data.lead, 153, 200, 1580, 26);
  const y = Math.max(355, lead.y + lead.height + 40);
  const highlights = Array.isArray(data.highlights) ? data.highlights : [];
  highlights.forEach((line, idx) => {
    const x = 152 + (idx % 2) * 828;
    const yy = y + Math.floor(idx / 2) * 132;
    const c = card(parent, "Key fact " + (idx + 1), x, yy, 760, 110);
    addRect(c, "Aqua marker", 25, 24, 9, 63, RGB.aqua, 4);
    addText(c, line, 57, 26, 674, 23, false);
  });
}

function createSpecs(parent, data) {
  const rows = Array.isArray(data.rows) ? data.rows : [];
  rows.forEach((r, i) => {
    const left = i < Math.ceil(rows.length / 2);
    const x = left ? 147 : 977;
    const y = 215 + (i % Math.ceil(rows.length / 2)) * 77;
    const rbg = i % 2 ? RGB.white : RGB.pearl;
    addRect(parent, "Spec cell " + (i + 1), x, y, 800, 70, rbg, 8);
    addText(parent, r[0], x + 15, y + 13, 270, 20, true, RGB.soft);
    addText(parent, r[1], x + 300, y + 13, 480, 20, false);
  });
  const cy = 215 + Math.ceil(rows.length / 2) * 77 + 33;
  addRect(parent, "Compatibility highlight", 147, cy, 1630, 165, RGB.pearl, 18);
  addText(parent, "Обратная совместимость", 174, cy + 19, 1430, 29, true);
  addText(parent, data.compatibility, 175, cy + 71, 1530, 22, false);
}

function createGames(parent, data) {
  const games = Array.isArray(data.games) ? data.games : [];
  games.forEach((g, i) => {
    const column = i % 3;
    const row = Math.floor(i / 3);
    const x = 135 + column * 556;
    const y = 205 + row * 558;
    const c = card(parent, "Game " + (i + 1) + " — " + g.title, x, y, 535, 522);
    addRect(c, "Game illustration slot " + (i + 1), 24, 24, 487, 150, RGB.line, 14);
    addText(c, "Место для обложки игры", 55, 78, 405, 21, false, RGB.soft);
    addText(c, g.title, 24, 202, 488, 27, true);
    addText(c, g.description, 24, 273, 485, 20);
  });
}

function createTimeline(parent, data) {
  const milestones = Array.isArray(data.milestones) ? data.milestones : [];
  milestones.forEach((m, i) => {
    const c = card(parent, "Service milestone " + (i + 1), 145 + i * 545, 215, 520, 390);
    addRect(c, "Aqua marker", 26, 26, 95, 7, RGB.aqua, 3);
    addText(c, m.date, 26, 69, 450, 29, true, RGB.aqua);
    addText(c, m.title, 26, 139, 462, 27, true);
    addText(c, m.description, 26, 209, 462, 20);
  });
  addText(parent, data.note, 155, 660, 1600, 23, false);
}

function createSection(section, main) {
  const n = figma.createFrame();
  main.appendChild(n);
  n.name = PREFIX + section.id;
  n.resize(EXPECTED_MAIN_WIDTH, section.height);
  n.fills = [{ type: "SOLID", color: RGB.white }];
  n.clipsContent = false;
  addRect(n, "Header accent", 147, 62, 108, 8, RGB.aqua, 4);
  addText(n, section.title, 147, 94, 1610, 61, true);
  if (section.kind === "story") createStory(n, section);
  if (section.kind === "specs") createSpecs(n, section);
  if (section.kind === "games") createGames(n, section);
  if (section.kind === "timeline") createTimeline(n, section);
  return n;
}


function audit(plan) {
  // Read-only structural QA. Does not require font loads, node writes or MCP.
  const baseline = analyze(plan);
  const main = findMain();
  const errors = baseline.errors.map((item) => "Anchor invalid: " + item.anchorName);
  const warnings = [];
  const sections = [];
  const minTextCount = { story: 6, specs: 35, games: 19, timeline: 11 };

  const getTextDescendants = (root) => {
    const result = [];
    const visit = (n) => {
      if (!("children" in n)) return;
      for (const child of n.children) {
        if (child.type === "TEXT") result.push(child);
        visit(child);
      }
    };
    visit(root);
    return result;
  };

  const localPos = (node, ancestor) => {
    let p = node, x = 0, y = 0;
    while (p && p !== ancestor) {
      x += p.x;
      y += p.y;
      p = p.parent;
    }
    return p === ancestor ? { x, y } : null;
  };

  for (const entry of plan.sections) {
    const matches = main.children.filter((n) => n.name === PREFIX + entry.id);
    if (matches.length !== 1) {
      errors.push(entry.id + ": expected exactly one restored section, found " + matches.length);
      continue;
    }
    const n = matches[0];
    const anchor = main.children.find((item) => item.name === entry.anchorName);
    const gapAfterAnchor = anchor ? Math.round((n.y - anchor.y - anchor.height) * 100) / 100 : null;
    if (gapAfterAnchor !== null && Math.abs(gapAfterAnchor) > 2)
      warnings.push(entry.id + ": section is not immediately after anchor (" + gapAfterAnchor + " px)");
    const isCompletedGallery = entry.kind === "games" &&
      n.children.filter((c) => c.name.startsWith("Game ")).length === 6 &&
      n.children.filter((c) => c.name.startsWith("Game ")).every((c, i) =>
        c.children.some((x) => x.name === "Game illustration slot " + (i + 1) &&
          Array.isArray(x.fills) && x.fills.some((p) => p.type === "IMAGE" && p.imageHash)));
    const acceptedHeights = isCompletedGallery
      ? [GALLERY_COMPACT_HEIGHT, DESKTOP_GALLERY_HEIGHT] : [entry.height];
    if (!acceptedHeights.some((h) => Math.abs(n.height - h) <= 1))
      warnings.push(entry.id + ": section height differs from expected (" + n.height +
        " vs " + acceptedHeights.join("/") + " px)");
    if (entry.kind === "games" && Math.abs(n.height - DESKTOP_GALLERY_HEIGHT) < 1) {
      const gameCards = n.children.filter((c) => c.name.startsWith("Game "));
      if (gameCards.length !== 6 || gameCards.some((c, i) =>
        Math.abs(c.height - DESKTOP_CARD_HEIGHT) > 1 ||
        Math.abs(c.y - (205 + Math.floor(i / 3) * DESKTOP_ROW_STEP)) > 1))
        warnings.push(entry.id + ": compact desktop card geometry is inconsistent");
    }
    if (Math.abs(n.width - EXPECTED_MAIN_WIDTH) > 1)
      warnings.push(entry.id + ": section width differs from 1920 px");

    const texts = getTextDescendants(n);
    const outside = [];
    const filler = [];
    for (const text of texts) {
      const pos = localPos(text, n);
      if (!pos) continue;
      if (pos.x < -3 || pos.y < -3 ||
          pos.x + text.width > n.width + 3 ||
          pos.y + text.height > n.height + 3)
        outside.push({ id: text.id, name: text.name.slice(0, 60), x: Math.round(pos.x), y: Math.round(pos.y) });
      if (/\b(?:lorem ipsum|mauris vehicula|donec venenatis)\b/i.test(text.characters))
        filler.push(text.id);
    }
    if (texts.length < minTextCount[entry.kind])
      warnings.push(entry.id + ": only " + texts.length + " text layers; expected at least " + minTextCount[entry.kind]);
    if (outside.length)
      warnings.push(entry.id + ": " + outside.length + " text layers extend outside the section");
    if (filler.length)
      warnings.push(entry.id + ": " + filler.length + " filler text layers remain");

    const imagePlaceholders = entry.kind === "games"
      ? n.children.filter((c) => c.name.startsWith("Game "))
        .filter((c, i) => !c.children.some((x) => x.name === "Game illustration slot " + (i + 1) &&
          Array.isArray(x.fills) && x.fills.some((p) => p.type === "IMAGE" && p.imageHash))).length
      : 0;
    sections.push({
      id: entry.id, nodeId: n.id,
      y: Math.round(n.y), height: Math.round(n.height),
      anchor: entry.anchorName, gapAfterAnchor,
      textLayers: texts.length, outsideText: outside, fillerText: filler,
      pendingGameIllustrations: imagePlaceholders,
    });
  }

  const flowNames = [
    "интро", "что за консоль", "история 1", "история 2", "история 3",
    "тех строение", "тех особенности", "Group 15", "Group 11",
    "Как работает 3D — процессная инфографика",
    "Наследие и влияние — интегрированная секция",
  ];
  const flow = main.children
    .filter((n) => n.name.startsWith(PREFIX) || flowNames.includes(n.name))
    .sort((a, b) => a.y - b.y);
  const joins = [];
  for (let i = 1; i < flow.length; i++) {
    const a = flow[i - 1], b = flow[i];
    const gap = Math.round((b.y - a.y - a.height) * 100) / 100;
    if (a.name.startsWith(PREFIX) || b.name.startsWith(PREFIX)) {
      joins.push({ from: a.name, to: b.name, gapPx: gap });
      if (Math.abs(gap) > 3)
        warnings.push("Boundary mismatch: " + a.name + " → " + b.name + " = " + gap + " px");
    }
  }
  const last = flow[flow.length - 1];
  const contentEnd = last ? Math.round(last.y + last.height) : 0;
  if (Math.abs(main.height - contentEnd) > 3)
    warnings.push("Main frame height " + main.height + " differs from last section end " + contentEnd);

  return {
    fileKey: figma.fileKey || "(not exposed by editor)",
    readOnly: true,
    frameHeight: main.height,
    expectedRestoredSections: plan.sections.length,
    foundRestoredSections: sections.length,
    errors, warnings, sections, joins,
    pendingGameIllustrations: sections.reduce((sum, s) => sum + s.pendingGameIllustrations, 0),
    status: errors.length ? "FAIL" : warnings.length ? "REVIEW" : "PASS",
  };
}

async function integrate(plan) {
  const before = analyze(plan);
  if (before.errors.length) {
    throw new Error("Missing/ambiguous anchors; no changes made: " + before.errors.map((x) => x.anchorName).join(", "));
  }
  if (!before.inserts) return { changed: false, report: before, createdNodeIds: [], shiftedNodeIds: [] };

  await prepareFonts(); // Load before moving or editing text-bearing containers.
  const main = findMain();
  const createdNodeIds = [];
  const shiftedNodeIds = [];

  for (const s of plan.sections) {
    if (main.children.some((n) => n.name === PREFIX + s.id)) continue;

    const anchor = main.children.find((n) => n.name === s.anchorName);
    const insertionY = anchor.y + anchor.height;
    // Only direct siblings are moved. Their child text remains untouched.
    const siblings = [...main.children].filter((n) => n !== anchor && n.y >= insertionY - 0.01);
    for (const sibling of siblings) {
      sibling.y += s.height;
      shiftedNodeIds.push(sibling.id);
    }
    const newSection = createSection(s, main);
    newSection.x = 0;
    newSection.y = insertionY;
    createdNodeIds.push(newSection.id);
    main.resize(EXPECTED_MAIN_WIDTH, main.height + s.height);
  }

  return {
    changed: true,
    createdNodeIds,
    shiftedNodeIds: [...new Set(shiftedNodeIds)],
    mainFrameId: main.id,
    frameHeight: main.height,
  };
}


/* Artwork import v0.3: approved local PNG/JPEG files only. */
const GALLERY_COMPACT_HEIGHT = 1080;
const DESKTOP_GALLERY_HEIGHT = 900;
const DESKTOP_CARD_HEIGHT = 310;
const DESKTOP_ROW_STEP = 340;
const MAX_ARTWORK_BYTES = 6 * 1024 * 1024;
const ALLOWED_ARTWORK_MIMES = ["image/png", "image/jpeg"];

function artworkTarget(plan) {
  const baseline = analyze(plan); // Includes file/Development-only signature checks.
  if (baseline.errors.length) throw new Error("Invalid content anchors. Run Analyze.");
  const main = findMain();
  const entry = plan.sections.find((s) => s.id === "game-library" && s.kind === "games");
  if (!entry || !Array.isArray(entry.games) || entry.games.length !== 6)
    throw new Error("Game gallery with six entries was not found in the content plan.");
  const galleries = main.children.filter((n) => n.name === PREFIX + "game-library");
  if (galleries.length !== 1) throw new Error("Expected one integrated game gallery.");
  const gallery = galleries[0];
  const cards = entry.games.map((game, i) => {
    const match = gallery.children.filter((n) => n.name === "Game " + (i + 1) + " — " + game.title);
    if (match.length !== 1) throw new Error("Game card " + (i + 1) + " not found or duplicated.");
    const card = match[0];
    const slots = card.children.filter((n) => n.type === "RECTANGLE" &&
      n.name === "Game illustration slot " + (i + 1));
    if (slots.length !== 1) throw new Error("Image slot not found in game card " + (i + 1));
    const titles = card.children.filter((n) => n.type === "TEXT" && n.characters === game.title);
    const descriptions = card.children.filter((n) => n.type === "TEXT" && n.characters === game.description);
    if (titles.length !== 1 || descriptions.length !== 1)
      throw new Error("Author text mismatch in game card " + (i + 1) + "; refusing to change it.");
    const placeholder = card.children.find((n) =>
      n.type === "TEXT" && n.characters === "Место для обложки игры");
    if (!placeholder) throw new Error("Original cover placeholder missing in game card " + (i + 1));
    const filled = Array.isArray(slots[0].fills)
      && slots[0].fills.some((p) => p.type === "IMAGE" && p.imageHash);
    return { index: i, card, slot: slots[0], title: titles[0], description: descriptions[0], placeholder, filled: !!filled };
  });
  return { main, gallery, entry, cards };
}

function validateArtworkFiles(files, expectBytes) {
  if (!Array.isArray(files) || files.length !== 6)
    throw new Error("Choose one image for each of the six game cards.");
  const seen = new Set();
  for (const f of files) {
    if (!f || !Number.isInteger(f.index) || f.index < 0 || f.index > 5 || seen.has(f.index))
      throw new Error("Image indices are duplicated or out of range.");
    seen.add(f.index);
    if (typeof f.name !== "string" || f.name.length < 1 || f.name.length > 240)
      throw new Error("Invalid local image filename.");
    if (!ALLOWED_ARTWORK_MIMES.includes(f.mime))
      throw new Error("Use PNG or JPEG, not " + f.mime + " (" + f.name + ")");
    if (!Number.isFinite(f.size) || f.size <= 0 || f.size > MAX_ARTWORK_BYTES)
      throw new Error("Image must be 1 byte–6 MiB: " + f.name);
    if (!Number.isInteger(f.width) || !Number.isInteger(f.height) ||
      f.width < 20 || f.height < 20 || f.width > 4096 || f.height > 4096)
      throw new Error("Image dimensions must be 20–4096 px: " + f.name);
    if (expectBytes && (typeof f.base64 !== "string" || !/^[A-Za-z0-9+/]+={0,2}$/.test(f.base64)))
      throw new Error("Image data missing or invalid: " + f.name);
  }
}

function previewArtwork(plan, files) {
  const { gallery, cards } = artworkTarget(plan);
  validateArtworkFiles(files, false);
  const coversLoaded = cards.filter((c) => c.filled).length;
  const willImport = cards.filter((c) => !c.filled).length;
  return {
    readOnly: true,
    sectionId: gallery.id, galleryHeight: gallery.height,
    completeCovers: coversLoaded,
    files: files.map((f) => ({ index: f.index + 1, name: f.name,
      pixels: f.width + "x" + f.height, sizeBytes: f.size })),
    missingCovers: willImport,
    willCompact: gallery.height > GALLERY_COMPACT_HEIGHT,
    expectedHeightAfter: Math.min(gallery.height, GALLERY_COMPACT_HEIGHT),
    note: "Existing image fills and author text will not be replaced."
  };
}


async function preflightArtworkLayout(cards, limitHeight = 400) {
  // Text is measured on temporary clones so all six descriptions are validated
  // before any existing card is resized or receives an image fill.
  const fonts = [];
  const names = new Set();
  for (const item of cards) {
    for (const text of [item.title, item.description]) {
      const used = typeof text.getRangeAllFontNames === "function"
        ? text.getRangeAllFontNames(0, text.characters.length)
        : [text.fontName];
      for (const name of used) {
        if (!name || typeof name.family !== "string" || typeof name.style !== "string") {
          throw new Error("Unknown font in game " + (item.index + 1) + "; cannot safely measure text.");
        }
        const key = name.family + "|" + name.style;
        if (!names.has(key)) { names.add(key); fonts.push(name); }
      }
    }
  }
  await Promise.all(fonts.map((font) => figma.loadFontAsync(font)));

  function measure(text, fontSize, width) {
    const clone = text.clone();
    try {
      clone.textAutoResize = "NONE";
      clone.resize(width, Math.max(50, text.height));
      clone.fontSize = fontSize;
      clone.textAutoResize = "HEIGHT";
      return clone.height;
    } finally {
      clone.remove();
    }
  }
  return cards.map((item) => {
    const titleHeight = measure(item.title, 23, 292);
    const descriptionHeight = measure(item.description, 18, 292);
    const descriptionY = 25 + titleHeight + 18;
    if (![titleHeight, descriptionHeight].every(Number.isFinite) ||
      descriptionY + descriptionHeight > limitHeight - 14) {
      throw new Error("Game card " + (item.index + 1) +
        " will overflow compact layout. No existing card was modified.");
    }
    return { index: item.index, titleHeight, descriptionHeight, descriptionY };
  });
}

async function importArtwork(plan, files) {
  const preview = previewArtwork(plan, files); // complete read-only preflight
  validateArtworkFiles(files, true);
  const { main, gallery, cards } = artworkTarget(plan);
  const needsCompact = gallery.height > GALLERY_COMPACT_HEIGHT;
  if (gallery.height < GALLERY_COMPACT_HEIGHT && preview.missingCovers)
    throw new Error("A compact desktop gallery has missing images. Refusing to reset its layout.");
  if (!preview.missingCovers && !needsCompact)
    return { changed: false, imported: 0, skipped: 6, compacted: false };

  // Measure all six existing titles/descriptions before changing any card.
  await prepareFonts();
  const measured = await preflightArtworkLayout(cards);
  // Verify *all* image data before touching existing scene nodes. Figma supports <=4096px.
  const images = [];
  for (const f of [...files].sort((a, b) => a.index - b.index)) {
    const bytes = figma.base64Decode(f.base64);
    if (bytes.length !== f.size) throw new Error("Image byte count mismatch: " + f.name);
    const image = figma.createImage(bytes);
    const actualSize = await image.getSizeAsync();
    if (actualSize.width !== f.width || actualSize.height !== f.height)
      throw new Error("Image dimensions changed during import: " + f.name);
    images[f.index] = image;
  }

  let imported = 0;
  for (const item of cards) {
    if (!item.filled) {
      item.slot.fills = [{ type: "IMAGE", scaleMode: "FIT", imageHash: images[item.index].hash }];
      item.slot.setPluginData("nintendo3ds-source-name", files.find((f) => f.index === item.index).name);
      imported++;
    }
    const c = item.card;
    c.resize(535, 400);
    item.slot.x = 24;
    item.slot.y = 24;
    item.slot.resize(170, 255);
    item.title.fontSize = 23;
    item.title.resize(292, 44);
    item.title.textAutoResize = "HEIGHT";
    item.title.x = 216;
    item.title.y = 25;
    item.description.fontSize = 18;
    item.description.resize(292, 50);
    item.description.textAutoResize = "HEIGHT";
    item.description.x = 216;
    item.description.y = measured[item.index].descriptionY;
    item.placeholder.visible = false;
    // The exact overflow check has already been completed against temporary
    // text clones. Do not throw mid-apply and leave half the gallery updated.
    c.y = 205 + Math.floor(item.index / 3) * 430;
  }

  let heightChange = 0;
  const oldHeight = gallery.height;
  if (needsCompact) {
    heightChange = GALLERY_COMPACT_HEIGHT - oldHeight;
    const oldEnd = gallery.y + oldHeight;
    const following = main.children.filter((n) =>
      n !== gallery && n.y >= oldEnd - 0.1);
    gallery.resize(gallery.width, GALLERY_COMPACT_HEIGHT);
    for (const node of following) node.y += heightChange;
    main.resize(main.width, main.height + heightChange);
  }
  return {
    changed: imported > 0 || needsCompact,
    imported, skipped: 6 - imported, compacted: needsCompact,
    galleryHeight: gallery.height, mainHeight: main.height,
    shiftedBy: heightChange, sectionId: gallery.id
  };
}


/* Desktop-only v0.5: independent, opt-in vertical layout refinement. */
function desktopGalleryTarget(plan) {
  const target = artworkTarget(plan);
  const { gallery, cards } = target;
  if (cards.some((c) => !c.filled))
    throw new Error("All six original covers must be imported before desktop compaction.");
  const initial = Math.abs(gallery.height - GALLERY_COMPACT_HEIGHT) < 1;
  const finished = Math.abs(gallery.height - DESKTOP_GALLERY_HEIGHT) < 1;
  if (!initial && !finished)
    throw new Error("Unknown gallery height; manual edits may exist. Refusing to overwrite layout.");
  const cardHeight = initial ? 400 : DESKTOP_CARD_HEIGHT;
  const rowStep = initial ? 430 : DESKTOP_ROW_STEP;
  for (const item of cards) {
    const c = item.card;
    if (Math.abs(c.width - 535) > 1 || Math.abs(c.height - cardHeight) > 1 ||
      Math.abs(c.y - (205 + Math.floor(item.index / 3) * rowStep)) > 1) {
      throw new Error("Game card " + (item.index + 1) +
        " was edited after import. Refusing automatic layout changes.");
    }
    if (item.slot.y + item.slot.height > DESKTOP_CARD_HEIGHT - 14)
      throw new Error("Game cover " + (item.index + 1) + " cannot fit the shorter card.");
  }
  return { ...target, initial, finished };
}

function previewDesktopGallery(plan) {
  const { main, gallery, cards, finished } = desktopGalleryTarget(plan);
  return {
    readOnly: true, willChange: !finished, galleryId: gallery.id,
    currentGalleryHeight: gallery.height, expectedGalleryHeight: DESKTOP_GALLERY_HEIGHT,
    currentPageHeight: main.height,
    expectedPageHeight: main.height + (finished ? 0 : DESKTOP_GALLERY_HEIGHT - gallery.height),
    currentCardHeight: cards[0].card.height, expectedCardHeight: DESKTOP_CARD_HEIGHT,
    preserved: ["six cover image fills", "all original titles", "all original descriptions"],
    note: "Before apply all six titles and descriptions will be measured on temporary clones."
  };
}

async function compactDesktopGallery(plan) {
  const before = previewDesktopGallery(plan);
  if (!before.willChange) return {
    changed: false, galleryHeight: DESKTOP_GALLERY_HEIGHT,
    mainHeight: before.currentPageHeight, shiftedBy: 0
  };
  const { main, gallery, cards } = desktopGalleryTarget(plan);
  // All text is measured before the first modification to an existing scene node.
  await preflightArtworkLayout(cards, DESKTOP_CARD_HEIGHT);
  const oldHeight = gallery.height;
  const difference = DESKTOP_GALLERY_HEIGHT - oldHeight;
  const oldEnd = gallery.y + oldHeight;
  const following = main.children.filter((n) => n !== gallery && n.y >= oldEnd - 0.1);
  for (const item of cards) {
    item.card.resize(item.card.width, DESKTOP_CARD_HEIGHT);
    item.card.y = 205 + Math.floor(item.index / 3) * DESKTOP_ROW_STEP;
  }
  gallery.resize(gallery.width, DESKTOP_GALLERY_HEIGHT);
  for (const node of following) node.y += difference;
  main.resize(main.width, main.height + difference);
  return {
    changed: true, modifiedCards: 6, preservedImageFills: true,
    galleryHeight: gallery.height, mainHeight: main.height,
    shiftedBy: difference, galleryId: gallery.id
  };
}


/* Header navigation v0.6 — six anchor links inside existing desktop intro. */
const HEADER_NAV_NAME = "NAV | desktop-header";
const HEADER_NAV_LINKS = [
  { label: "что за консоль?", slug: "console", frameName: "что за консоль" },
  { label: "история", slug: "history", frameName: "история 1" },
  { label: "техническое составляющее", slug: "technical", frameName: "тех строение" },
  { label: "Программные обеспечения", slug: "software", frameName: "ПО", parentName: "Group 15" },
  { label: "Онлайн сервисы", slug: "online", frameName: "Group 11" },
  { label: "наследие", slug: "legacy", frameName: "Наследие и влияние — интегрированная секция" },
];

function resolveHeaderNavigation(plan) {
  assertSafeTarget(plan);
  const main = findMain();
  assertDevelopmentSignature(main);
  const hero = main.children.filter((n) => n.type === "FRAME" && n.name === "интро");
  if (hero.length !== 1 || Math.abs(hero[0].width - 1920) > 1 ||
      Math.abs(hero[0].y) > 1 || hero[0].height < 900) {
    throw new Error("Expected one original 1920px intro frame at the top of Development.");
  }
  const targetLinks = HEADER_NAV_LINKS.map((def) => {
    let parent = main;
    if (def.parentName) {
      const parents = main.children.filter((n) => n.name === def.parentName && "children" in n);
      if (parents.length !== 1) throw new Error("Header target container is missing or ambiguous: " + def.parentName);
      parent = parents[0];
    }
    // The historical online-services block is named "Group 11" and may be a
    // Figma GROUP rather than FRAME. The original resolver incorrectly
    // discarded groups even though the existing section was present.
    const matches = parent.children.filter((n) => n.name === def.frameName);
    if (matches.length !== 1) throw new Error("Header target is missing or ambiguous: " + def.frameName);
    const target = matches[0];
    const isValidTarget = target.type === "FRAME" ||
      (def.slug === "online" && target.type === "GROUP");
    if (!isValidTarget)
      throw new Error("Header target has unsupported type: " + def.frameName + " (" + target.type + ")");
    return { ...def, target };
  });
  const navNodes = hero[0].children.filter((n) => n.name === HEADER_NAV_NAME);
  if (navNodes.length > 1) throw new Error("Multiple desktop navigation frames already exist.");
  return { main, hero: hero[0], targetLinks, nav: navNodes[0] || null };
}

function verifyHeaderNavigation(nav, links) {
  if (nav.type !== "FRAME" || Math.abs(nav.width - 1680) > 1 ||
      Math.abs(nav.height - 84) > 1 || Math.abs(nav.x - 120) > 1 ||
      Math.abs(nav.y - 34) > 1) throw new Error("Existing header menu geometry was modified.");
  const items = nav.children.filter((n) => n.name.startsWith("NAV | link | "));
  if (items.length !== 6 || nav.children.length !== 7)
    throw new Error("Existing header menu is incomplete or was edited.");
  for (const link of links) {
    const button = items.find((n) => n.name === "NAV | link | " + link.slug);
    if (!button || button.type !== "FRAME" || button.children.length !== 1 ||
        button.children[0].type !== "TEXT" ||
        button.children[0].characters !== link.label) {
      throw new Error("Existing header link is incomplete: " + link.label);
    }
    const reactions = button.reactions || [];
    const match = reactions.some((r) => r.trigger && r.trigger.type === "ON_CLICK" &&
      (r.actions || (r.action ? [r.action] : [])).some((a) =>
        a.type === "NODE" && a.navigation === "SCROLL_TO" && a.destinationId === link.target.id));
    if (!match) throw new Error("Existing header link has an incorrect Scroll to action: " + link.label);
  }
  return true;
}

function previewHeaderNavigation(plan) {
  const { hero, targetLinks, nav } = resolveHeaderNavigation(plan);
  if (nav) verifyHeaderNavigation(nav, targetLinks);
  return {
    readOnly: true, willChange: !nav, heroId: hero.id,
    menu: { x: 120, y: 34, width: 1680, height: 84 },
    navigation: "SCROLL_TO", count: targetLinks.length,
    links: targetLinks.map((link) => ({
      label: link.label, anchor: "#" + link.slug,
      frameName: link.frameName, nodeId: link.target.id,
      nodeType: link.target.type
    })),
    note: "Prototype Scroll to actions are checked structurally; click-test the prototype after apply."
  };
}

async function applyHeaderNavigation(plan) {
  const before = previewHeaderNavigation(plan);
  if (!before.willChange) return {
    changed: false, heroId: before.heroId, count: 6, links: before.links
  };
  const { hero, targetLinks } = resolveHeaderNavigation(plan);
  await prepareFonts();
  // Appended last to intro: menu is above existing artwork, but does not move or edit any existing nodes.
  const nav = figma.createFrame();
  hero.appendChild(nav);
  try {
    nav.name = HEADER_NAV_NAME;
    nav.resize(1680, 84);
    nav.x = 120; nav.y = 34;
    nav.cornerRadius = 19;
    nav.clipsContent = false;
    nav.fills = [{ type: "SOLID", color: RGB.white, opacity: 0.94 }];
    nav.strokes = [{ type: "SOLID", color: RGB.line, opacity: 0.85 }];
    nav.strokeWeight = 1;
    nav.effects = [{
      type: "DROP_SHADOW", color: { r: 0.05, g: 0.13, b: 0.17, a: 0.10 },
      offset: { x: 0, y: 8 }, radius: 22, visible: true, blendMode: "NORMAL"
    }];
    const items = [];
    for (const link of targetLinks) {
      const button = figma.createFrame();
      nav.appendChild(button);
      button.name = "NAV | link | " + link.slug;
      button.clipsContent = false;
      button.fills = [{ type: "SOLID", color: RGB.white, opacity: 0.001 }];
      const label = figma.createText();
      button.appendChild(label);
      label.name = "Link text | " + link.slug;
      label.fontName = { family: "Inter", style: "Regular" };
      label.fontSize = 18;
      label.fills = [{ type: "SOLID", color: RGB.dark }];
      label.characters = link.label;
      label.textAutoResize = "WIDTH_AND_HEIGHT";
      const width = Math.ceil(label.width) + 24;
      button.resize(width, 48);
      label.x = 12;
      label.y = (48 - label.height) / 2;
      await button.setReactionsAsync([{
        trigger: { type: "ON_CLICK" },
        actions: [{
          type: "NODE", destinationId: link.target.id,
          navigation: "SCROLL_TO", transition: null
        }]
      }]);
      items.push({ button, width });
    }
    const totalWidth = items.reduce((sum, item) => sum + item.width, 0);
    const usable = 1680 - 2 * 27;
    if (totalWidth > usable - 5 * 12)
      throw new Error("Header navigation does not fit one line at Inter 18px.");
    const gap = (usable - totalWidth) / 5;
    let x = 27;
    for (const item of items) {
      item.button.x = x;
      item.button.y = 18;
      x += item.width + gap;
    }
    // Small accent mirrors the cyan markers in the accepted page sections.
    const accent = figma.createRectangle();
    nav.appendChild(accent);
    accent.name = "NAV | aqua accent";
    accent.resize(108, 4);
    accent.x = 31;
    accent.y = 0;
    accent.cornerRadius = 2;
    accent.fills = [{ type: "SOLID", color: RGB.aqua }];
    verifyHeaderNavigation(nav, targetLinks);
    return {
      changed: true, heroId: hero.id, menuId: nav.id,
      count: items.length, navigation: "SCROLL_TO",
      preservedHeroChildren: true,
      links: targetLinks.map((link) => ({
        label: link.label, anchor: "#" + link.slug,
        targetId: link.target.id, targetFrame: link.frameName
      }))
    };
  } catch (error) {
    nav.remove(); // rollback this new nav subtree; original intro remains untouched
    throw error;
  }
}


/* v0.7 — lossless visual content transfer via Figma's native cross-file copy.
 * This script NEVER reads or writes the designer's original; the user copies
 * Group 11 and pastes it into the Development file with the temporary name.
 */
const GROUP11_IMPORT_NAME = "IMPORT | Group 11";
const GROUP11_SOURCE_HEIGHT = 4364;
const GROUP11_SOURCE_CHILDREN = [
  "Desktop - 15", "Desktop - 16", "Desktop - 17", "Desktop - 18"
];

function validateGroup11Copy(node) {
  if (!node || !["GROUP", "FRAME"].includes(node.type) ||
      Math.abs(node.width - 1920) > 2 ||
      Math.abs(node.height - GROUP11_SOURCE_HEIGHT) > 3)
    throw new Error("Imported Group 11 must be the 1920×4364 designer block (GROUP/FRAME).");
  if (!("children" in node) || node.children.length !== 4)
    throw new Error("Imported Group 11 must have four direct Desktop frames.");
  for (const name of GROUP11_SOURCE_CHILDREN) {
    const matching = node.children.filter(n => n.name === name && n.type === "FRAME");
    if (matching.length !== 1)
      throw new Error("Imported Group 11 is missing original frame: " + name);
  }
  const intro = node.children.find(n => n.name === "Desktop - 15");
  const image = node.children.find(n => n.name === "Desktop - 16");
  if (!intro.children.some(n => n.type === "TEXT" && n.characters === "Онлайн-сервисы и сетевые функции") ||
      !image.children.some(n => n.type === "INSTANCE" && n.name === "onlik"))
    throw new Error("Imported Group 11 lacks original intro title or image/component instance.");
}

function group11MenuRoute(main, destinationId) {
  const hero = main.children.filter(n => n.name === "интро" && n.type === "FRAME");
  if (hero.length !== 1) throw new Error("Unable to locate original intro.");
  const menu = hero[0].children.filter(n => n.name === HEADER_NAV_NAME);
  if (!menu.length) return null;
  if (menu.length !== 1) throw new Error("Duplicate header navigation frames.");
  const buttons = menu[0].children.filter(n => n.name === "NAV | link | online");
  if (buttons.length !== 1 || typeof buttons[0].setReactionsAsync !== "function")
    throw new Error("Header online-services link is missing or cannot be updated.");
  const button = buttons[0];
  const original = button.reactions || [];
  const routes = [];
  for (const r of original) {
    if (!r.trigger || r.trigger.type !== "ON_CLICK") continue;
    for (const a of r.actions || (r.action ? [r.action] : [])) {
      if (a.type === "NODE" && a.navigation === "SCROLL_TO")
        routes.push(a.destinationId);
    }
  }
  if (routes.length !== 1 || routes[0] !== destinationId)
    throw new Error("The existing Online services menu route no longer points to Group 11. Refusing automatic replacement.");
  const updated = original.map(r => ({
    ...r,
    actions: (r.actions || (r.action ? [r.action] : [])).map(a =>
      a.type === "NODE" && a.navigation === "SCROLL_TO" &&
      a.destinationId === destinationId ? { ...a, destinationId: "__NEW_GROUP__" } : a)
  }));
  return { button, original, updated };
}

function inspectGroup11Transfer(plan) {
  assertSafeTarget(plan);
  const main = findMain();
  assertDevelopmentSignature(main);
  const existing = main.children.filter(n => n.name === "Group 11");
  if (existing.length !== 1)
    throw new Error("Expected exactly one existing Group 11 inside Frame 1; found " + existing.length +
      ". Rename the pasted designer copy to IMPORT | Group 11.");
  const old = existing[0];
  const sources = [
    ...figma.currentPage.children.filter(n => n.name === GROUP11_IMPORT_NAME),
    ...main.children.filter(n => n.name === GROUP11_IMPORT_NAME),
  ];
  if (sources.length > 1) throw new Error("Found multiple imported Group 11 candidates.");
  const source = sources[0] || null;
  const gallery = main.children.filter(n => n.name === "RESTORE | game-library");
  const closure = main.children.filter(n => n.name === "RESTORE | online-service-closure");
  if (gallery.length !== 1 || closure.length !== 1 ||
      Math.abs(gallery[0].height - 900) > 1 ||
      Math.abs(gallery[0].y + gallery[0].height - old.y) > 3 ||
      Math.abs(old.y + old.height - closure[0].y) > 3)
    throw new Error("Development has unexpected gallery / Group 11 / closure joins; no replacement permitted.");
  const already = !source && Math.abs(old.height - GROUP11_SOURCE_HEIGHT) <= 3;
  if (already) validateGroup11Copy(old);
  if (!source && !already)
    throw new Error("Designer copy not found. Paste Group 11 from original onto Development canvas and rename it IMPORT | Group 11.");
  if (source) {
    if (source.parent !== figma.currentPage && source.parent !== main)
      throw new Error("Imported copy must be directly on the page or inside Frame 1, not nested in another frame.");
    validateGroup11Copy(source);
    if (old.height >= GROUP11_SOURCE_HEIGHT - 3)
      throw new Error("Development Group 11 already has designer dimensions; refusing to overwrite.");
    if (source.id === old.id) throw new Error("Source and destination have identical IDs.");
  }
  const nav = group11MenuRoute(main, old.id);
  const delta = source ? source.height - old.height : 0;
  if (source && (delta < 0 || delta > 4000))
    throw new Error("Unexpected Group 11 size delta: " + delta);
  return { main, old, source, nav, delta, closure: closure[0], already };
}

function previewGroup11Transfer(plan) {
  const t = inspectGroup11Transfer(plan);
  const { main, old, source, nav, delta, already } = t;
  return {
    readOnly: true, willChange: !already,
    originalFileUntouched: true, targetFile: "Nintendo 3DS — Development",
    existingNodeId: old.id,
    importedNodeId: source ? source.id : null,
    sourceType: source ? source.type : old.type,
    currentGroupHeight: old.height,
    importedGroupHeight: source ? source.height : old.height,
    heightChange: delta,
    currentPageHeight: main.height,
    expectedPageHeight: main.height + delta,
    preserved: ["native designer layers and images", "restored gallery", "online closure", "other sections"],
    menuAnchorUpdate: !!nav,
    subframes: GROUP11_SOURCE_CHILDREN,
    note: "Apply moves the designer copy into Frame 1, replaces old Group 11 and retargets the online header link."
  };
}

async function applyGroup11Transfer(plan) {
  const t = inspectGroup11Transfer(plan);
  const { main, old, source, nav, delta, already } = t;
  if (already) return {
    changed: false, groupId: old.id,
    groupHeight: old.height, pageHeight: main.height, shiftedBy: 0
  };
  const originalPageHeight = main.height;
  const originalOldName = old.name;
  const originalOldVisible = old.visible;
  const oldParentIndex = main.children.indexOf(old);
  const sourceParent = source.parent;
  const sourceParentIndex = sourceParent.children.indexOf(source);
  const sourceX = source.x, sourceY = source.y, sourceName = source.name;
  const end = old.y + old.height;
  const following = main.children.filter(n => n !== old && n !== source && n.y >= end - 0.1);
  const positions = following.map(n => ({ node: n, y: n.y }));
  let inserted = false;
  let routed = false;
  try {
    main.insertChild(oldParentIndex, source);
    inserted = true;
    source.name = "Group 11";
    source.x = old.x;
    source.y = old.y;
    if (Math.abs(source.height - GROUP11_SOURCE_HEIGHT) > 3)
      throw new Error("Source Group 11 geometry changed after moving.");
    old.name = "BACKUP | Group 11 before designer transfer";
    old.visible = false;
    for (const { node, y } of positions) node.y = y + delta;
    main.resize(main.width, originalPageHeight + delta);
    if (nav) {
      const reactions = nav.updated.map(r => ({
        ...r,
        actions: r.actions.map(a =>
          a.destinationId === "__NEW_GROUP__" ? { ...a, destinationId: source.id } : a)
      }));
      await nav.button.setReactionsAsync(reactions);
      routed = true;
    }
    const report = audit(plan);
    if (report.status !== "PASS")
      throw new Error("Group 11 sync would fail structural QA: " +
        [...report.errors, ...report.warnings].join("; "));
    old.remove(); // The final operation: Undo can restore the old group if necessary.
    return {
      changed: true, oldNodeId: old.id, newNodeId: source.id,
      currentGroupHeight: source.height, pageHeight: main.height,
      shiftedBy: delta, nextSectionY: t.closure.y,
      menuAnchorUpdated: routed, preservedDesignerChildren: GROUP11_SOURCE_CHILDREN,
      qaStatus: report.status, qaWarnings: report.warnings.length
    };
  } catch (error) {
    const failures = [];
    if (routed && nav) {
      try { await nav.button.setReactionsAsync(nav.original); }
      catch (e) { failures.push("menu: " + String(e.message || e)); }
    }
    try { main.resize(main.width, originalPageHeight); }
    catch (e) { failures.push("main: " + String(e.message || e)); }
    for (const { node, y } of positions) {
      try { node.y = y; }
      catch (e) { failures.push("section: " + String(e.message || e)); }
    }
    try { old.name = originalOldName; old.visible = originalOldVisible; }
    catch (e) { failures.push("backup: " + String(e.message || e)); }
    if (inserted) {
      try {
        sourceParent.insertChild(sourceParentIndex, source);
        source.name = sourceName;
        source.x = sourceX; source.y = sourceY;
      } catch (e) { failures.push("source: " + String(e.message || e)); }
    }
    if (failures.length) throw new Error("Group 11 sync failed (" + String(error.message || error) +
      "); rollback incomplete (" + failures.join("; ") + "). Use Figma Undo.");
    throw error;
  }
}


/* Desktop technical 3D section: only still PNG in Figma; real WebGL in Tilda. */
const TECH3D_SECTION="тех строение";
const TECH3D_SLOT="Nintendo 3DS — реальные органы управления";
const TECH3D_KEY="nintendo3ds-technical-3d-poster-v1";
// Existing, verified Development-only illustration at node 2008:70.
// Only this previously observed image may be replaced without plugin metadata.
// Any other untracked designer image remains protected.
const TECH3D_ACCEPTED_OLD_IMAGE="d2571f34a972fa8751b3c29f540916008ae0dd20";
function tech3dCheckMeta(m,bytes=false) {
 if(!m || m.mime!=="image/png" || m.width!==780 || m.height!==700 ||
    m.size<5000 || m.size>4*1024*1024 || !m.name?.toLowerCase().endsWith(".png") ||
    typeof m.signature!=="string" || m.signature.length>280 ||
    !m.signature.startsWith(m.name+":"+m.size+":"))
    throw Error("Poster must be PNG 780×700 px, 5KB–4MB.");
 if(bytes && (!m.base64 || typeof m.base64!=="string"))
    throw Error("Missing poster bytes.");
}
function tech3dTarget(plan) {
 assertSafeTarget(plan);
 const main=findMain();
 assertDevelopmentSignature(main);
 const match=main.children.filter(n=>n.name===TECH3D_SECTION && n.type==="FRAME");
 if(match.length!==1)throw Error("Expected one technical construction section.");
 const section=match[0];
 if(Math.abs(section.width-1920)>1||Math.abs(section.height-975)>1)
   throw Error("Technical construction geometry differs from accepted 1920×975.");
 const slots=section.children.filter(n=>n.name===TECH3D_SLOT && n.type==="RECTANGLE");
 if(slots.length!==1)throw Error("Technical illustration slot missing or ambiguous.");
 const slot=slots[0];
 if(Math.abs(slot.x-566)>1||Math.abs(slot.y-162)>1||
    Math.abs(slot.width-780)>1||Math.abs(slot.height-700)>1)
   throw Error("Central illustration rectangle changed geometry; refusing to overwrite.");
 for(let i=1;i<=4;i++) {
   if(section.children.filter(n=>n.name==="Карточка органа управления "+i).length!==1)
     throw Error("Control card "+i+" missing or duplicated.");
 }
 const prior=slot.getPluginData(TECH3D_KEY)||"";
 if(!Array.isArray(slot.fills))throw Error("Unsupported existing fills.");
 const images=slot.fills.filter(f=>f.type==="IMAGE");
 if(images.length>1 || (images.length===1 && !prior &&
    images[0].imageHash!==TECH3D_ACCEPTED_OLD_IMAGE))
   throw Error("An untracked designer image occupies the 3D slot; refusing to overwrite.");
 return {main,section,slot,prior};
}
function tech3dPreview(plan,m) {
 tech3dCheckMeta(m);
 const {main,section,slot,prior}=tech3dTarget(plan);
 return {
   readOnly:true,willChange:prior!==m.signature,
   sectionId:section.id,sectionName:section.name,
   slotId:slot.id,x:slot.x,y:slot.y,width:slot.width,height:slot.height,
   currentPageHeight:main.height,expectedPageHeight:main.height,
   preservedControlCards:4,selectedFile:m.name,
   sourcePoster:m.sourceName||m.name, existingImage:
     slot.fills.filter(f=>f.type==="IMAGE").map(f=>f.imageHash),
   figmaContent:"static GLB v2 render poster",siteContent:"interactive GLB on Tilda",
   note:"No author texts, cards, section dimensions or WebGL code are changed in Figma."
 };
}
async function tech3dApply(plan,m) {
 tech3dCheckMeta(m,true);
 const preview=tech3dPreview(plan,m);
 if(!preview.willChange)return {changed:false,slotId:preview.slotId,pageHeight:preview.currentPageHeight};
 const {main,section,slot,prior}=tech3dTarget(plan);
 const bytes=figma.base64Decode(m.base64);
 if(bytes.length!==m.size)throw Error("Poster file size changed after preview.");
 const image=figma.createImage(bytes);
 const size=await image.getSizeAsync();
 if(size.width!==780||size.height!==700)throw Error("Poster intrinsic dimensions differ from preview.");
 const previousFills=slot.fills;
 try {
   slot.fills=[{type:"IMAGE",scaleMode:"FILL",imageHash:image.hash}];
   slot.setPluginData(TECH3D_KEY,m.signature);
 }catch(e){
   slot.fills=previousFills;
   slot.setPluginData(TECH3D_KEY,prior);
   throw e;
 }
 return {changed:true,slotId:slot.id,sectionId:section.id,posterSize:"780×700",
   preservedControlCards:4,sectionHeight:section.height,pageHeight:main.height,
   interactiveViewer:"Tilda only"};
}

figma.ui.onmessage = async (message) => {
  try {
    const plan = message.plan;
    if (message.action === "analyze") {
      const report = analyze(plan);
      figma.ui.postMessage({ type: "result", action: "analyze", report });
    } else if (message.action === "audit") {
      const report = audit(plan);
      figma.ui.postMessage({ type: "result", action: "audit", report });
    } else if (message.action === "preview-artwork") {
      const report = previewArtwork(plan, message.files);
      figma.ui.postMessage({ type: "result", action: "preview-artwork", requestId: message.requestId, report });
    } else if (message.action === "import-artwork") {
      const report = await importArtwork(plan, message.files);
      figma.ui.postMessage({ type: "result", action: "import-artwork", report });
    } else if (message.action === "preview-desktop-gallery") {
      const report = previewDesktopGallery(plan);
      figma.ui.postMessage({ type: "result", action: "preview-desktop-gallery",
        requestId: message.requestId, report });
    } else if (message.action === "apply-desktop-gallery") {
      const report = await compactDesktopGallery(plan);
      figma.ui.postMessage({ type: "result", action: "apply-desktop-gallery", report });
    } else if (message.action === "preview-header-nav") {
      const report = previewHeaderNavigation(plan);
      figma.ui.postMessage({ type: "result", action: "preview-header-nav",
        requestId: message.requestId, report });
    } else if (message.action === "apply-header-nav") {
      const report = await applyHeaderNavigation(plan);
      figma.ui.postMessage({ type: "result", action: "apply-header-nav", report });
    } else if (message.action === "preview-group11-transfer") {
      const report = previewGroup11Transfer(plan);
      figma.ui.postMessage({ type: "result", action: "preview-group11-transfer",
        requestId: message.requestId, report });
    } else if (message.action === "apply-group11-transfer") {
      const report = await applyGroup11Transfer(plan);
      figma.ui.postMessage({ type: "result", action: "apply-group11-transfer", report });
    } else if (message.action === "preview-tech3d") {
      const report=tech3dPreview(plan,message.meta);
      figma.ui.postMessage({type:"result",action:"preview-tech3d",requestId:message.requestId,report});
    } else if (message.action === "apply-tech3d") {
      const report=await tech3dApply(plan,message.meta);
      figma.ui.postMessage({type:"result",action:"apply-tech3d",report});
    } else if (message.action === "integrate") {
      const report = await integrate(plan);
      figma.ui.postMessage({ type: "result", action: "integrate", report });
    } else {
      throw new Error("Unknown action.");
    }
  } catch (error) {
    figma.ui.postMessage({ type: "error", message: String(error && error.message ? error.message : error) });
  }
};
