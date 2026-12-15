// Run only to refresh the locally hosted, pinned UI dependencies and FPO photography.
import { mkdir, writeFile, readFile } from 'node:fs/promises';
const root = new URL('../public/assets/', import.meta.url);
const assets = {
  'vendor/bootstrap.min.css': 'https://cdn.jsdelivr.net/npm/bootstrap@5.3.8/dist/css/bootstrap.min.css',
  'vendor/bootstrap.min.js': 'https://cdn.jsdelivr.net/npm/bootstrap@5.3.8/dist/js/bootstrap.min.js',
  'vendor/fontawesome/css/fontawesome.min.css': 'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.7.2/css/fontawesome.min.css',
  'vendor/fontawesome/css/solid.min.css': 'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.7.2/css/solid.min.css',
  'vendor/fontawesome/css/brands.min.css': 'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.7.2/css/brands.min.css',
  'vendor/fontawesome/webfonts/fa-solid-900.woff2': 'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.7.2/webfonts/fa-solid-900.woff2',
  'vendor/fontawesome/webfonts/fa-brands-400.woff2': 'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.7.2/webfonts/fa-brands-400.woff2',
  'images/camino.webp': 'https://images.unsplash.com/photo-1704475065776-8d607ae4df55?fm=webp&fit=crop&w=1000&h=1200&q=76',
  'images/camino-small.webp': 'https://images.unsplash.com/photo-1704475065776-8d607ae4df55?fm=webp&fit=crop&w=600&h=720&q=74',
  'images/comunidad.webp': 'https://images.unsplash.com/photo-1511632765486-a01980e01a18?fm=webp&fit=crop&w=900&q=78',
  'images/educacion.webp': 'https://images.unsplash.com/photo-1524178232363-1fb2b075b655?fm=webp&fit=crop&w=900&q=78',
  'images/bicicleta.webp': 'https://images.unsplash.com/photo-1485965120184-e220f721d03e?fm=webp&fit=crop&w=900&q=78',
  'images/ciudad.webp': 'https://images.unsplash.com/photo-1449824913935-59a10b8d2000?fm=webp&fit=crop&w=900&q=78',
  'images/encuentro.webp': 'https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?fm=webp&fit=crop&w=900&q=78',
};
await Promise.all(Object.entries(assets).map(async ([path, url]) => {
  const target = new URL(path, root);
  await mkdir(new URL('./', target), { recursive: true });
  const res = await fetch(url, { signal: AbortSignal.timeout(45000) });
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  // Only WOFF2 files are distributed with the site.
  if (path.startsWith('vendor/fontawesome/css/')) {
    const css = (await res.text()).replace(/,url\(\.\.\/webfonts\/fa-[\w-]+\.ttf\) format\("truetype"\)/g, '');
    await writeFile(target, css);
  } else {
    await writeFile(target, Buffer.from(await res.arrayBuffer()));
  }
  console.log(`Saved ${path}`);
}));
// Use only the existing symbol, without redrawing or recoloring the corporate mark.
const original = await readFile(new URL('images/logos/Isologotipo-AVT-vertical.svg', root), 'utf8');
const symbol = original.slice(original.lastIndexOf('  <g>'), original.lastIndexOf('</svg>'));
await writeFile(new URL('images/simbolo.svg', root), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="110 45 400 425"><style>.st0{fill:#f5c72a}.st1{fill:#313538}</style>${symbol}</svg>`);
// Exclusively Google Fonts, hosted locally to make the preview independent of third-party requests.
const fontRequest = 'https://fonts.googleapis.com/css2?family=Lora:ital,wght@0,400..600;1,400..500&family=Nunito+Sans:wght@400..900&display=swap';
const fontResponse = await fetch(fontRequest, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36' } });
if (!fontResponse.ok) throw new Error('Google Fonts CSS download failed');
const fontCSS = await fontResponse.text();
const blocks = [...fontCSS.matchAll(/\/\* (latin(?:-ext)?) \*\/\s*(@font-face\s*\{[^}]+\})/g)];
if (!blocks.length) throw new Error('Expected Google Fonts WOFF2 latin subsets');
await mkdir(new URL('fonts/',root), {recursive:true});
const sources = new Map();
const localCSS = await Promise.all(blocks.map(async ([, subset, block]) => {
  const remote = block.match(/url\(([^)]+)\)/)[1];
  let filename = sources.get(remote);
  if (!filename) {
    filename = `google-font-${sources.size + 1}.woff2`;
    sources.set(remote,filename);
    const response = await fetch(remote);
    if (!response.ok) throw new Error('Font download failed');
    await writeFile(new URL(`fonts/${filename}`,root), Buffer.from(await response.arrayBuffer()));
  }
  return `/* Google Fonts · ${subset} */\n${block.replace(remote, `../fonts/${filename}`)}`;
}));
await writeFile(new URL('css/fonts.css',root), localCSS.join('\n'));
for (const [name, remote] of Object.entries({
  'lora-OFL.txt': 'https://raw.githubusercontent.com/google/fonts/main/ofl/lora/OFL.txt',
  'nunito-sans-OFL.txt': 'https://raw.githubusercontent.com/google/fonts/main/ofl/nunitosans/OFL.txt',
})) {
  const response = await fetch(remote);
  if (!response.ok) throw new Error(`License download failed: ${name}`);
  await writeFile(new URL(`fonts/${name}`,root),await response.text());
}
console.log('Saved Google Fonts (Latin / Latin Extended) and OFL licenses');
