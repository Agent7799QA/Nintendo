import { cp, mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { loadDesign } from './figma.mjs';
import { renderDesign } from './render.mjs';

const here = fileURLToPath(new URL('.', import.meta.url));
const repo = resolve(here, '..');
const privateOutput = join(repo, '.local');
const { values: { figma } } = parseArgs({ options: { figma: { type: 'string' } } });
if (!figma) {
  console.error('Usage: npm run build:website -- --figma "/absolute/path/to/3DS(4).fig"');
  process.exit(1);
}

const design = loadDesign(await readFile(resolve(figma)));
const { artwork, anchorMarkup, defs, assets, toolbar, width, height } = renderDesign(design);
const toolbarMarkup = toolbar ? `<div class="sticky-toolbar" role="navigation" aria-label="Разделы сайта">
      <svg viewBox="0 0 ${width} ${toolbar.height}" width="${width}" height="${toolbar.height}">${toolbar.artwork}</svg>
    </div>` : '';
const html = `<!doctype html>
<html lang="ru">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="Nintendo 3DS">
  <title>Nintendo 3DS</title>
  <link rel="stylesheet" href="./desktop.css">
  <script type="module" src="./desktop.mjs"></script>
</head>
<body>
  <main class="desktop" aria-label="Nintendo 3DS">
    ${anchorMarkup}
    ${toolbarMarkup}
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" class="artboard">
      <defs>${defs}</defs>
      ${artwork}
    </svg>
  </main>
</body>
</html>
`;

await mkdir(privateOutput, { recursive: true });
const staging = await mkdtemp(join(privateOutput, 'site-build-'));
const destination = join(privateOutput, 'site');
try {
  const modelDirectory = 'assets/models/nintendo-3ds';
  await Promise.all([
    mkdir(join(staging, 'assets', 'figma'), { recursive: true }),
    mkdir(join(staging, modelDirectory), { recursive: true }),
    mkdir(join(staging, 'vendor'), { recursive: true }),
  ]);
  await Promise.all([
    writeFile(join(staging, 'index.html'), html),
    writeFile(join(staging, '.nojekyll'), ''),
    cp(join(here, 'desktop.css'), join(staging, 'desktop.css')),
    cp(join(here, 'desktop.mjs'), join(staging, 'desktop.mjs')),
    cp(join(repo, 'node_modules', '@google', 'model-viewer', 'dist', 'model-viewer.min.js'),
      join(staging, 'vendor', 'model-viewer.min.js')),
    cp(join(repo, 'node_modules', '@google', 'model-viewer', 'LICENSE'),
      join(staging, 'vendor', 'model-viewer.LICENSE')),
    cp(join(repo, modelDirectory, 'Nintendo3DS_CleanInteractive.glb'),
      join(staging, modelDirectory, 'Nintendo3DS_CleanInteractive.glb')),
    ...[...assets].map(([asset, data]) => writeFile(join(staging, asset), data)),
  ]);
  await rm(destination, { recursive: true, force: true });
  await rename(staging, destination);
} finally {
  await rm(staging, { recursive: true, force: true });
}
console.log(`Built ${width} × ${height} desktop with ${assets.size} Figma images at ${destination}`);
