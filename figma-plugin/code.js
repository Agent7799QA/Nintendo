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

function analyze(plan) {
  assertSafeTarget(plan);
  const main = findMain();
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
