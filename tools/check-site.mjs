// Revisa el resultado publicado, sin servidor ni solicitudes de red.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { events, notes, stories } from '../data/content.mjs';
import { contactInfo, highlights } from '../data/original.mjs';

const root = fileURLToPath(new URL('../dist/', import.meta.url));
const origin = 'https://dev.avt.org.ar';
const demos = ['/demo-1/', '/demo-2/'];
const routes = ['', 'nosotros/', 'prevencion/', 'casos/', 'notas/', 'eventos/', 'contacto/', 'privacidad/', 'terminos/'];
for (const [section, entries] of Object.entries({ notas: notes, casos: stories, eventos: events })) {
  for (const { slug } of entries) routes.push(section + '/' + slug + '/');
}

const files = new Set(readdirSync(root, { recursive: true, withFileTypes: true })
  .filter(entry => entry.isFile())
  .map(entry => '/' + relative(root, join(entry.parentPath, entry.name)).split(sep).join('/')));
const read = path => readFileSync(join(root, path), 'utf8');
const issues = new Set();
const fail = (path, reason) => issues.add(path + ' → ' + reason);
const pages = new Map();
const index = path => path.endsWith('/') ? path + 'index.html' : path;

for (const file of ['/index.html', '/.htaccess', '/contact.php', ...demos.flatMap(d => routes.map(r => index(d + r)))]) {
  if (!files.has(file)) fail(file, 'falta en dist');
}

// Extrae las etiquetas del HTML estático generado, sin confundir comentarios o JSON con contenido.
for (const path of files) {
  if (!path.endsWith('.html')) continue;
  const html = read(path).replace(/<!--[\s\S]*?-->/g, '').replace(/(<script\b[^>]*>)[\s\S]*?<\/script>/gi, '$1');
  const tags = [];
  const ids = new Set();
  for (const match of html.matchAll(/<([a-z][\w-]*)\b((?:[^>"']|"[^"]*"|'[^']*')*)>/gi)) {
    const attrs = {};
    for (const [, key, a, b, c] of match[2].matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)) {
      attrs[key.toLowerCase()] = (a ?? b ?? c).replaceAll('&amp;', '&');
    }
    if (attrs.id) {
      if (ids.has(attrs.id)) fail(path, 'id duplicado #' + attrs.id);
      ids.add(attrs.id);
    }
    tags.push({ name: match[1].toLowerCase(), attrs, offset: match.index });
  }
  pages.set(path, { tags, ids, html });
}

// Los fragmentos se validan después de registrar los id de todas las páginas.
function checkURL(path, raw) {
  if (!raw || raw.startsWith('data:')) return;
  const url = new URL(raw, origin + path);
  if (url.origin !== origin) return;
  let target = index(decodeURIComponent(url.pathname));
  if (!files.has(target) && pages.has(target + '/index.html')) target += '/index.html';
  if (!files.has(target)) fail(path, 'destino inexistente ' + raw);
  if (url.hash && pages.has(target) && !pages.get(target).ids.has(decodeURIComponent(url.hash.slice(1)))) {
    fail(path, 'ancla inexistente ' + raw);
  }
  return target;
}

function checkCSS(path, css) {
  for (const [, raw] of css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/url\(\s*["']?([^'")]+?)["']?\s*\)/gi)) {
    if (!raw.startsWith('#')) checkURL(path, raw);
  }
}
for (const path of files) if (path.endsWith('.css')) checkCSS(path, read(path));

for (const [path, { html, tags }] of pages) {
  const demo = demos.find(prefix => path.startsWith(prefix));
  const links = new Set();
  const images = new Set();
  const footer = html.search(/<footer\b/i);
  const canonical = tags.filter(t => t.name === 'link' && t.attrs.rel === 'canonical');
  if (canonical.length !== 1 || canonical[0].attrs.href !== origin + path.replace(/index\.html$/, '')) {
    fail(path, 'URL canónica incorrecta');
  }
  if (!tags.some(t => t.name === 'meta' && t.attrs.name === 'robots' && /\bnoindex\b/i.test(t.attrs.content))) {
    fail(path, 'falta noindex');
  }
  if (tags.filter(t => t.name === 'h1').length !== 1) fail(path, 'se espera un único h1');

  for (const { name, attrs, offset } of tags) {
    const target = checkURL(path, attrs.href);
    const src = checkURL(path, attrs.src);
    if (name === 'img') images.add(src);
    if (name === 'a' && target) {
      links.add(target);
      if (demo && pages.has(target) && !target.startsWith(demo) && target !== '/index.html' && (footer < 0 || offset < footer)) {
        fail(path, 'enlace fuera de la demo ' + attrs.href);
      }
    }
    for (const attr of ['action', 'poster', 'data-bs-target']) checkURL(path, attrs[attr]);
    if (['og:image', 'twitter:image'].includes(attrs.property || attrs.name)) checkURL(path, attrs.content);
    if (attrs.srcset && !attrs.srcset.includes('data:')) {
      for (const part of attrs.srcset.split(',')) checkURL(path, part.trim().split(/\s+/)[0]);
    }
    if (attrs.style) checkCSS(path, attrs.style);
  }
  for (const [, css] of html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) checkCSS(path, css);
  if (path === '/index.html') {
    for (const d of demos) if (!links.has(index(d))) fail(path, 'falta enlace a ' + d);
  }
  if (demo) {
    if (demo === '/demo-1/') {
      if (!tags.some(t => t.attrs.href === '#arriba')) fail(path, 'falta volver arriba');
      if (!tags.some(t => t.attrs.href === contactInfo.instagram && t.attrs.target === '_blank')) fail(path, 'revisar Instagram');
      if (!tags.some(t => t.attrs.href === 'mailto:' + contactInfo.email)) fail(path, 'falta el correo institucional');
      if (/fa-facebook|hero-footnote|4\.522|Formación para conductores profesionales/.test(html)) fail(path, 'contenido retirado de la Demo 1');
      if (path === '/demo-1/index.html') {
        for (const event of highlights) {
          const href = demo + 'eventos/' + event.slug + '/';
          if (!tags.some(t => t.attrs.href === href && t.attrs.class === 'featured-event')) fail(path, 'falta destacado ' + href);
        }
      }
    } else if (html.includes('demo-1.css') || html.includes('brand-country') || html.includes('featured-events')) {
      fail(path, 'la Demo 2 incluye cambios exclusivos de la Demo 1');
    }
    if (!images.has('/assets/images/avt-horizontal.svg')) fail(path, 'falta el logo de AVT a color');
    if (!images.has('/assets/images/avt-horizontal-gris.svg')) fail(path, 'falta el logo gris de AVT');
    if (footer < 0 || !/Desarrollado\s+por/i.test(html.slice(footer)) ||
        !tags.some(t => t.name === 'a' && t.offset > footer && /^https:\/\/(?:www\.)?xerif\.com\.ar\/?$/.test(t.attrs.href))) {
      fail(path, 'revisar crédito o enlace de Xerif en el pie');
    }
  }
}

if (issues.size) {
  console.error([...issues].join('\n'));
  process.exitCode = 1;
} else {
  console.log(pages.size + ' páginas verificadas. Selector, demos, recursos, enlaces y anclas correctos.');
}
