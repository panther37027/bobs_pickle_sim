// Builds a self-contained preview of the current checkout into .preview/
// for publishing as a claude.ai artifact (see CLAUDE.md → "Preview page").
//
// - relative asset paths (base "./") so it works at any URL
// - its title says which branch and commit it is
//
// Usage: npm run preview:page
import { execSync } from 'node:child_process';
import { readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const { build } = await import('vite');

const git = (cmd) => {
  try {
    return execSync(`git ${cmd}`, { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim();
  } catch {
    return '';
  }
};
const branch = git('rev-parse --abbrev-ref HEAD') || 'local';
const sha = git('rev-parse --short HEAD') || 'uncommitted';
const dirty = git('status --porcelain') ? '+changes' : '';
const label = `preview · ${branch} @ ${sha}${dirty}`;

const outDir = resolve('.preview');
rmSync(outDir, { recursive: true, force: true });

await build({
  base: './',
  logLevel: 'warn',
  build: { outDir, emptyOutDir: true, sourcemap: false },
});

// The artifact host doesn't serve .glb files: wrap each model's bytes in JSON (base64), named
// .glb.json, and tell the game (manifest.modelSuffix) to load and unwrap those instead.
const walk = (d) =>
  readdirSync(d, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)],
  );
for (const file of walk(resolve(outDir, 'assets')).filter((f) => f.endsWith('.glb'))) {
  // The page decodes this itself: the viewer refuses data: links, so no embedded-URI glTF.
  writeFileSync(`${file}.json`, JSON.stringify({ glb: readFileSync(file).toString('base64') }));
  rmSync(file);
}
const manifestPath = resolve(outDir, 'assets', 'manifest.json');
try {
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  writeFileSync(manifestPath, JSON.stringify({ ...manifest, modelSuffix: '.json' }, null, 2));
} catch {
  // no models built
}

// Page title and the search description artifact pages need.
const indexPath = resolve(outDir, 'index.html');
const description =
  'Preview of a 3D pickleball simulator for teaching: eight situations about shot choice, each to ' +
  'play, pause, rewind, slow down and compare, with the path of the ball drawn in the air.';
const html = readFileSync(indexPath, 'utf8').replace(
  /<title>[^<]*<\/title>/,
  `<title>Bob’s Pickle Sim preview</title>\n    <meta name="claude:search" content="${description}" />`,
);
writeFileSync(indexPath, html);

console.log(`Preview built: ${outDir}  (${label})`);
