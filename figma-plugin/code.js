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
    if (Math.abs(n.height - entry.height) > 1)
      warnings.push(entry.id + ": section height differs from plan (" + n.height + " vs " + entry.height + " px)");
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
      ? texts.filter((t) => t.characters.includes("Место для обложки игры")).length : 0;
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

figma.ui.onmessage = async (message) => {
  try {
    const plan = message.plan;
    if (message.action === "analyze") {
      const report = analyze(plan);
      figma.ui.postMessage({ type: "result", action: "analyze", report });
    } else if (message.action === "audit") {
      const report = audit(plan);
      figma.ui.postMessage({ type: "result", action: "audit", report });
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
