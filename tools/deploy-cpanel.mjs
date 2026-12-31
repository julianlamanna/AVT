import { randomUUID } from 'node:crypto';
import { aliasSignature, fingerprint, scopedConfig, sharedRoot } from './production-routing.mjs';
import { readdirSync, readFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const devCovers = ['demo-1/index.html', 'demo-2/index.html', 'index.html'];
const config = ['.htaccess', 'contact.php'];
const sections = ['casos', 'contacto', 'eventos', 'nosotros', 'notas', 'prevencion', 'privacidad', 'terminos'];
const productionCovers = ['index.html', ...sections.map(name => name + '/index.html')];
// cPanel también admite operaciones de escritura por GET. Se restringen por función.
const readEndpoints = new Set([
  '/execute/DomainInfo/domains_data', '/execute/Fileman/list_files', '/execute/Fileman/get_file_content',
]);

function validatePackage(files, target) {
  if (!['dev', 'production'].includes(target)) throw new Error('Destino de publicación desconocido.');
  const production = target === 'production';
  const covers = production ? productionCovers : devCovers;
  const required = [...covers, ...config, 'assets/images/avt-horizontal.svg'];
  if (production) required.push('assets/css/original.css');
  if (!required.every(key => files.get(key)?.length)) throw new Error('Faltan archivos esenciales en el paquete de AVT.');
  const routes = production ? sections : ['demo-1', 'demo-2'];
  for (const [key, data] of files) {
    if (config.includes(key)) continue;
    if (/^(?:assets|_astro)\/(?:[\w-][\w.-]*\/)*[\w-][\w.-]*\.(?:js|css|webp|svg|woff2?|ttf|jpg|jpeg|png|txt)$/.test(key)) {
      if (production && /\/(?:demo-[12]\.(?:css|webp)|(?:demos|modern|selector)\.css|gallery\.js|manrope-[^/]+)$/i.test(key)) {
        throw new Error('Recurso de demostración en producción: ' + key);
      }
      continue;
    }
    if (key !== 'index.html' && !(routes.includes(key.split('/')[0]) && /^(?:[\w-]+\/)+index\.html$/.test(key))) {
      throw new Error('Archivo no permitido en dist: ' + key);
    }
    if (production) {
      const html = data.toString();
      const canonical = 'https://avt.org.ar/' + key.replace(/index\.html$/, '');
      if (!html.includes('<link rel="canonical" href="' + canonical + '"') || /dev\.avt\.org\.ar|\/demo-[12](?:\/|["'?#])|\bnoindex\b/i.test(html)) {
        throw new Error('Ruta de producción incorrecta: ' + key);
      }
    }
  }
  if (production && /noindex/i.test(files.get('.htaccess').toString())) {
    throw new Error('El paquete de producción contiene noindex en .htaccess.');
  }
}

// El paquete completo se valida antes de entregarlo a GitHub y de nuevo al descargarlo.
export function readPackage(dir, target = 'dev') {
  const files = new Map();
  function visit(folder) {
    for (const item of readdirSync(join(dir, folder), { withFileTypes: true })) {
      const key = posix.join(folder, item.name);
      if (key !== '.htaccess' && !/^[\w-][\w.-]*$/.test(item.name)) throw new Error('Nombre no permitido en dist.');
      if (item.isDirectory()) visit(key);
      else if (item.isFile()) files.set(key, readFileSync(join(dir, key)));
      else throw new Error('Archivo no permitido en dist: ' + key);
    }
  }
  visit('');
  validatePackage(files, target);
  return files;
}

export async function deploy(files, env, request = fetch, report = console.log, reviewed = sharedRoot) {
  const { CPANEL_USERNAME: user, AVT_ACTIONS: token, GITHUB_REPOSITORY, GITHUB_REF, GITHUB_SHA: sha, AVT_TARGET: target = 'dev' } = env;
  const production = target === 'production';
  const readOnly = env.AVT_READ_ONLY === 'true';
  const branch = production ? 'main' : 'dev';
  const host = production ? 'avt.org.ar' : 'dev.avt.org.ar';
  const refresh = production && env.AVT_CONFIRM === 'renovar-cache-avt.org.ar';
  const panel = 'https://' + host + ':2083';
  const covers = production ? productionCovers : devCovers;
  if (GITHUB_REPOSITORY !== 'julianlamanna/AVT' || GITHUB_REF !== 'refs/heads/' + branch || !/^[a-f0-9]{40}$/.test(sha)) {
    throw new Error('Se necesita un commit de la rama ' + branch + ' de julianlamanna/AVT.');
  }
  if (env.AVT_READ_ONLY !== undefined && !['true', 'false'].includes(env.AVT_READ_ONLY)) {
    throw new Error('Valor de AVT_READ_ONLY desconocido. No se modificó el servidor.');
  }
  if (readOnly && (!production || files != null || env.AVT_CONFIRM || env.AVT_SOLO_CACHE === 'true')) {
    throw new Error('La prueba de solo lectura requiere producción sin paquete, confirmación de publicación ni purga.');
  }
  if (production && (env.GITHUB_EVENT_NAME !== 'workflow_dispatch' || (!readOnly && !refresh && env.AVT_CONFIRM !== host) || env.AVT_SOLO_CACHE === 'true')) {
    throw new Error('Producción requiere una ejecución manual con confirmación explícita de la operación.');
  }
  if (!user || !/^[a-z0-9_-]+$/.test(user) || !token || token.trim() !== token || /[\r\n]/.test(token)) {
    throw new Error(production ? 'Revisá AVT_PROD_CPANEL_USERNAME y AVT_PROD_CPANEL_TOKEN en production.' : 'Configurá los secretos CPANEL_USERNAME y AVT_ACTIONS.');
  }
  if (!readOnly) validatePackage(files, target);
  const recipient = env.AVT_PROD_CONTACT_EMAIL;
  const mailMarker = "const AVT_MAIL_FILE = '';";
  if (production && !readOnly && !refresh) {
    if (!recipient || recipient.length > 254 || !/^[a-z\d._%+-]+@[\w.-]+\.[a-z]{2,}$/i.test(recipient) || /\.invalid$/i.test(recipient)) {
      throw new Error('Revisá AVT_PROD_CONTACT_EMAIL en production.');
    }
    if (!files.get('contact.php').toString().includes(mailMarker)) throw new Error('Falta la configuración privada de contacto.');
  }

  async function call(path, params, body) {
    if (readOnly && (body || !readEndpoints.has(path))) throw new Error('Operación no permitida en modo de solo lectura.');
    if (refresh && (body || (!readEndpoints.has(path) && path !== '/execute/NginxCaching/clear_cache'))) throw new Error('Operación no permitida al revisar la caché.');
    const url = new URL(path, panel);
    url.search = new URLSearchParams(params);
    // Los errores de red y de JSON pueden incluir rutas de la cuenta o partes de la respuesta.
    let res;
    try {
      res = await request(url, {
        method: body ? 'POST' : 'GET', body, redirect: 'error', signal: AbortSignal.timeout(45000),
        headers: { Authorization: 'cpanel ' + user + ':' + token, Accept: 'application/json' },
      });
    } catch (error) {
      const code = error.cause?.code;
      const reason = ['UND_ERR_CONNECT_TIMEOUT', 'ECONNRESET', 'ETIMEDOUT', 'ENOTFOUND', 'EAI_AGAIN', 'ECONNREFUSED', 'CERT_HAS_EXPIRED', 'ERR_TLS_CERT_ALTNAME_INVALID'].includes(code) ? ' (' + code + ')' : '';
      throw new Error('Conexión interrumpida con cPanel' + reason + '. Revisá el certificado y el acceso HTTPS al puerto 2083.');
    }
    if (res.status === 401 || res.status === 403) throw new Error('Acceso denegado por cPanel. Revisá el usuario, el token y sus permisos.');
    if (!res.ok) throw new Error(`cPanel respondió HTTP ${res.status} en ${path}.`);
    try { return await res.json(); }
    catch { throw new Error('La respuesta de cPanel no es JSON válido. Revisá el acceso a la API.'); }
  }
  async function api(method, params, body) {
    const reply = await call('/execute/' + method, params, body);
    const result = reply?.result ?? reply;
    if (result?.status !== 1 || result.errors?.length) throw new Error('cPanel rechazó ' + method + '. Revisá el acceso a la API.');
    return result.data;
  }
  async function list(dir) {
    const data = await api('Fileman/list_files', { dir, show_hidden: 1 });
    if (!Array.isArray(data) && !Array.isArray(data?.dirs) && !Array.isArray(data?.files)) {
      throw new Error('No se pudo verificar el listado de archivos de cPanel.');
    }
    const rows = Array.isArray(data) ? data : [...(data.dirs || []), ...(data.files || [])];
    if (rows.some(row => !row?.file || !row.type)) throw new Error('Listado de archivos incompleto en cPanel.');
    return new Map(rows.map(row => [row.file, row.type]));
  }
  async function upload(dir, batch) {
    const body = new FormData();
    batch.forEach(([name, content], i) => body.append('file-' + i, new Blob([content]), name));
    const data = await api('Fileman/upload_files', { dir, overwrite: 0 }, body);
    if (+data.failed !== 0 || +data.succeeded !== batch.length) throw new Error('Carga incompleta en la carpeta de preparación.');
  }

  // Los destinos son fijos y deben coincidir con lo que informa cPanel para la cuenta.
  const domains = await api('DomainInfo/domains_data', { format: 'list' });
  if (!Array.isArray(domains)) throw new Error('cPanel no devolvió la lista de dominios de la cuenta.');
  if (readOnly) report('Autenticación de cPanel correcta. Acceso de lectura a los dominios confirmado.');
  const site = domains.find(row => row.domain === host);
  const home = site?.homedir;
  const folder = production ? 'public_html' : host;
  const root = home + '/' + folder;
  // Se informa la clase de alias, nunca su nombre. Un alias desconocido sigue bloqueando la publicación.
  const allowed = [host, 'www.' + host];
  const aliases = row => String(row.serveralias || '').toLowerCase().split(/[\s,]+/).filter(Boolean).map(a => a.replace(/\.$/, ''));
  const isolated = production && site && aliasSignature(aliases(site)) === reviewed.aliases;
  const layout = rows => JSON.stringify(rows.map(row => [row.domain, row.documentroot, row.serveralias]).sort());
  const service = alias => /^(?:mail|webmail|cpanel|webdisk|cpcontacts|cpcalendars|autodiscover|whm|ftp)\.avt\.org\.ar$/.test(alias);
  const shared = [];
  for (const row of domains) {
    if (!row.documentroot) continue;
    const other = posix.resolve('/', row.documentroot);
    if (other !== root) {
      if (other.startsWith(root + '/') || root.startsWith(other + '/')) shared.push('raíz anidada');
      continue;
    }
    if (!allowed.includes(row.domain)) shared.push('otro dominio con la misma raíz');
    for (const alias of aliases(row)) {
      if (allowed.includes(alias)) continue;
      if (!production) {
        if (['avt.org.ar', 'www.avt.org.ar'].includes(alias)) shared.push('producción');
        continue;
      }
      // Solo son válidos como alias del dominio principal, nunca como otro sitio con la misma raíz.
      if (row.domain === host && service(alias)) {
        if (readOnly) report('Alias de servicio propio de AVT reconocido.');
        continue;
      }
      if (isolated && row === site && /^[a-z0-9.-]+$/.test(alias) && alias !== 'dev.avt.org.ar') continue;
      const label = alias === 'dev.avt.org.ar' ? 'alias de desarrollo'
        : alias.startsWith('*.') ? 'alias comodín'
        : alias.endsWith('.avt.org.ar') ? 'otro subdominio de AVT'
        : /(?:^|\.)avt\.org\.ar\./.test(alias) ? 'alias con sufijo externo'
        : /(?:^|\.)(?:cpanel\.site|cpanel\.net|nuthost\.com|ferozo\.com|servidoraweb\.net|servidoraweb\.com)$/.test(alias) ? 'alias de proveedor'
        : !/^[\w.-]+$/.test(alias) ? 'formato de alias no reconocido'
        : alias.startsWith('www.') ? 'alias www externo' : 'otro alias externo';
      shared.push(label);
    }
  }
  if (readOnly && shared.length && site) {
    report('Conflictos del dominio sin divulgar nombres: ' + shared.join(', ') + '.');
    report('Huella de los alias del dominio: ' + aliasSignature(aliases(site)));
  }
  if (!/^\/home\d*\/[\w-]+$/.test(home) || posix.basename(home) !== user || site.documentroot !== root) {
    throw new Error('No se pudo confirmar el directorio exclusivo de ' + host + '. Revisá la cuenta y la raíz en Dominios.');
  }
  const conflict = 'Se requiere un directorio exclusivo. Revisá los alias y las raíces compartidas o anidadas.';
  if (shared.length && !readOnly) throw new Error(conflict);
  const homeDirs = await list(home);
  if (homeDirs.get(folder) !== 'dir') throw new Error('No se encontró el directorio exclusivo esperado para ' + host + '.');
  if (production && homeDirs.has('.avt-mail') && homeDirs.get('.avt-mail') !== 'dir') throw new Error('El directorio privado de contacto es inválido.');
  const existing = await list(root);
  if (readOnly) {
    report('La raíz de avt.org.ar coincide con public_html y se pudo consultar su contenido.');
    report('Archivos iniciales de la raíz: ' + (['.htaccess', 'index.html', 'index.php', 'index.htm', 'default.html', 'assets'].filter(name => existing.has(name)).join(', ') || 'ninguno de los índices o recursos previstos') + '.');
    report(existing.has('contact.php') ? 'Existe contact.php. Se validará su procedencia.' : 'No existe contact.php.');
  }
  const managed = [...sections, 'assets', '_astro'];
  let previousRules;
  for (const name of [...managed, ...config, 'demo-1', 'demo-2', 'index.html']) {
    const expected = name.includes('.') ? 'file' : 'dir';
    if (existing.has(name) && existing.get(name) !== expected) throw new Error('Tipo inesperado en el destino: ' + name);
  }
  if (production) {
    if ([...existing.keys()].some(name => /^(?:demo-[12]|(?:index|default)\.(?:php\d*|htm|shtml|cgi|pl)|default\.html)$/i.test(name))) {
      throw new Error('Hay otra portada o demos en la raíz de producción. No se modificó el servidor.');
    }
    if (existing.has('.htaccess')) {
      const { content } = await api('Fileman/get_file_content', { dir: root, file: '.htaccess' });
      if (readOnly && typeof content === 'string') {
        const rules = ['RewriteRule', 'RewriteCond', 'Redirect', 'DirectoryIndex', 'Deny', 'Require', 'AddHandler', 'SetHandler', 'GeoIP'].filter(name => new RegExp('^\\s*' + name, 'im').test(content));
        report('Directivas detectadas sin valores: ' + (rules.join(', ') || 'ninguna de las consultadas') + '.');
      }
      if (typeof content !== 'string' || /noindex/i.test(content)) throw new Error('Revisá el .htaccess de producción antes de publicar.');
      previousRules = content;
    }
    if (existing.has('contact.php')) {
      const { content } = await api('Fileman/get_file_content', { dir: root, file: 'contact.php' });
      if (!/^const AVT_MAIL_FILE = '[a-f0-9-]{36}\.txt';/m.test(content)) {
        throw new Error('El contact.php existente no pertenece al despliegue administrado de AVT. Se conservó sin cambios.');
      }
    }
  }
  const current = existing.has('index.html')
    ? await api('Fileman/get_file_content', { dir: root, file: 'index.html' })
    : { content: '' };
  const firstInstall = production && !existing.has('index.html') && !managed.some(name => existing.has(name));
  const release = isolated ? 'avt-site-' + randomUUID() : 'next';
  if (isolated) {
    if (typeof previousRules !== 'string' || typeof current.content !== 'string' || fingerprint(current.content) !== reviewed.index ||
        existing.has(release) || existing.has('contact.php') || managed.some(name => existing.has(name))) {
      throw new Error('La portada o las carpetas de la raíz compartida cambiaron. No se modificó el servidor.');
    }
    scopedConfig(previousRules, release, new Map());
    if (readOnly || refresh) {
      const active = previousRules.match(/^RewriteRule \S+ (avt-site-[a-f0-9-]{36})\/index\.html \[END\]$/m)?.[1];
      if (active && existing.get(active) === 'dir') {
        const contents = await list(root + '/' + active);
        if (!['index.html', 'contact.php', '.htaccess'].every(key => contents.get(key) === 'file')) {
          throw new Error('La carpeta activa está incompleta. Revisá el respaldo de AVT.');
        }
        report('Versión aislada activa en avt.org.ar y www. Portada anterior de los alias intacta.');
      } else {
        report('No hay una versión aislada activa. La portada anterior sigue en la raíz.');
        if (active || refresh || env.AVT_REQUIRE_ACTIVE === 'true') throw new Error('No se encontró la versión activa de AVT.');
      }
    }
    report('Se conservarán la portada original y los alias. Solo avt.org.ar y www usarán la versión aislada.');
  }
  const knownSite = current.content?.includes('AVT') && current.content.includes('https://' + host + '/');
  if (readOnly && existing.has('index.html') && typeof current.content === 'string') {
    const html = current.content;
    const flags = ['AVT', 'avt.org.ar', 'Tránsito', 'Víctimas', 'Nuthost', 'ServidoraWeb', 'cPanel', 'en construcción', 'próximamente', 'en desarrollo', 'coming soon', '<form', 'wordpress'].filter(word => html.toLowerCase().includes(word.toLowerCase()));
    report('Huella de la portada previa: ' + fingerprint(html));
    report('Indicadores de portada (' + Buffer.byteLength(html) + ' bytes): ' + (flags.join(', ') || 'sin coincidencias') + '.');
  }
  if (shared.length) throw new Error(conflict);
  const knownSelector = !production && current.content?.includes('AVT') && current.content.includes('demo-1/') && current.content.includes('demo-2/');
  if (!isolated && !firstInstall && !knownSite && !knownSelector) {
    if (readOnly && existing.has('index.html')) {
      const placeholder = /cgi-sys\/defaultwebpage\.cgi|default web site page|future home of something quite cool|(?:sitio|dominio).{0,40}(?:en construcci[oó]n|alojado en|en preparaci[oó]n)|(?:nuthost|servidoraweb).{0,60}(?:bienvenido|p[aá]gina por defecto)/i;
      report(placeholder.test(current.content)
        ? 'El index.html parece una portada predeterminada del hosting. Verificala manualmente.'
        : 'El index.html no presenta indicios claros de una portada predeterminada del hosting.');
    }
    throw new Error('No se reconoció la portada anterior de AVT. No se modificó el servidor.');
  }
  if (readOnly) {
    report(firstInstall ? 'Raíz disponible para la primera instalación.' : 'Portada anterior de AVT reconocida.');
    report('Prueba de solo lectura terminada. No se subieron ni movieron archivos y no se purgó la caché.');
    return;
  }

  const isAVT = domain => /(^|\.)avt\.org\.ar$/i.test(domain);

  // La instalación ya verificó el origen. Al ejecutar solo el control de caché
  // se vuelve a comprobar el paquete antes de considerar una renovación.
  async function checkProductionCache() {
    const targets = [...files.keys()].filter(name => !config.includes(name))
      .map(name => ({ name, url: publicURL(name) }));
    // Los estilos y scripts con versión fija pueden tener su propia entrada en NGINX.
    const versions = new Set();
    for (const [page, html] of files) {
      if (!page.endsWith('index.html')) continue;
      for (const [, name, version] of html.toString().matchAll(/(?:href|src)=["']\/((?:assets|_astro)\/[\w./-]+)\?v=([\w.-]+)["']/g)) {
        if (!files.has(name) || versions.has(name + '?' + version)) continue;
        versions.add(name + '?' + version);
        const url = publicURL(name);
        url.searchParams.set('v', version);
        targets.push({ name, url });
      }
    }
    if (isolated) targets.push({ name: 'index.html', url: new URL('https://www.avt.org.ar/') });

    async function differences(pages, versioned = false) {
      const stale = [];
      for (const target of pages) {
        if (request === fetch) await delay(1000);
        const url = new URL(target.url);
        if (versioned) url.searchParams.set('v', randomUUID());
        const www = url.hostname !== host;
        const res = await request(url, { signal: AbortSignal.timeout(20000), redirect: www ? 'manual' : 'error' });
        if (www && [301, 302, 307, 308].includes(res.status) &&
            /^https:\/\/avt\.org\.ar\/?(?:\?.*)?$/i.test(res.headers.get('location'))) continue;
        if (res.status !== 200) throw new Error('No se pudo revisar ' + target.url.href + '. HTTP ' + res.status);
        if (!files.get(target.name).equals(Buffer.from(await res.arrayBuffer()))) stale.push(target);
      }
      return stale;
    }

    async function checkOrigin(pages) {
      if ((await differences(pages, true)).length) {
        throw new Error('El origen no coincide con el paquete. No se modificó la caché.');
      }
    }

    if (refresh) await checkOrigin(targets);
    const candidates = await differences(targets);
    if (candidates.length) {
      // No confundir propagación transitoria ni errores HTTP con una copia anterior.
      if (request === fetch) await delay(2500);
      await checkOrigin(candidates);
      const stale = await differences(candidates);
      if (stale.length) {
        const urls = items => items.map(item => item.url.href).join(', ');
        report('Copias desactualizadas confirmadas: ' + urls(stale));
        // La operación alcanza toda la cuenta. Solo se admiten AVT y sus alias revisados.
        const latest = await api('DomainInfo/domains_data', { format: 'list' });
        if (!Array.isArray(latest) || layout(latest) !== layout(domains)) {
          throw new Error('Cambió la configuración de los dominios. No se modificó la caché compartida.');
        }
        const reviewedAliases = isolated ? aliases(site) : [];
        const allowedHost = name => isAVT(name) || reviewedAliases.includes(name);
        if (latest.some(row => (row.domain && !allowedHost(row.domain)) || !aliases(row).every(allowedHost))) {
          throw new Error('La cuenta aloja otros dominios. No se modificó la caché compartida.');
        }
        await api('NginxCaching/clear_cache', {});
        report('Caché de la cuenta renovada una vez sin modificar archivos.');
        if (request === fetch) await delay(2500);
        const remaining = await differences(targets);
        if (remaining.length) throw new Error('Sigue desactualizada la caché de ' + urls(remaining));
      } else report('Las diferencias se resolvieron solas. No se renovó la caché.');
    } else report('La caché ya está actualizada. No hizo falta renovarla.');

    if (isolated) {
      const after = await api('Fileman/get_file_content', { dir: root, file: 'index.html' });
      if (after.content !== current.content) throw new Error('La portada de los alias cambió.');
      report('Portada anterior de los alias intacta.');
    }
    report('Verificadas ' + targets.length + ' URL públicas de producción.');
  }

  if (refresh) {
    if (!isolated) throw new Error('La renovación requiere la configuración de alias verificada de AVT.');
    await checkProductionCache();
    return;
  }

  // Una revisión de caché nunca prepara ni traslada archivos. Solo se permite
  // en una cuenta de AVT y con la versión esperada ya presente en el origen.
  if (!production && env.AVT_SOLO_CACHE === 'true') {
    if (domains.some(row => row.domain && !isAVT(row.domain))) {
      throw new Error('La cuenta aloja otros dominios. No se modificó la caché compartida.');
    }
    if (!existing.has('demo-1') || !existing.has('demo-2') ||
        current.content.trim() !== files.get('index.html').toString().trim()) {
      throw new Error('El selector publicado no coincide con el paquete. No se modificó la caché.');
    }
    const targets = [
      ...covers, 'assets/css/style.css', 'assets/css/modern.css', 'assets/css/selector.css',
      'demo-1/nosotros/index.html', 'assets/css/team.css', 'assets/js/team.js',
    ];
    await Promise.all(targets.map(name => verify(name)));
    const stale = await Promise.all(targets.map(async name => {
      const res = await request(publicURL(name), { signal: AbortSignal.timeout(20000), redirect: 'error' });
      if (!res.ok && res.status !== 404) throw new Error('Error al comprobar la caché de ' + name);
      return !files.get(name).equals(Buffer.from(await res.arrayBuffer()));
    }));
    if (stale.some(Boolean)) {
      await api('NginxCaching/clear_cache', {});
      report('Caché temporal de AVT renovada.');
      await Promise.all(targets.map(name => verify(name, false)));
    }
    report('Selector, páginas y estilos verificados en las URL sin parámetros.');
    return;
  }

  const run = '.avt-' + sha.slice(0, 8) + '-' + randomUUID();
  const work = home + '/' + run;
  const next = work + '/' + release;
  const backup = work + '/previous';
  report('Respaldo privado de esta operación en ~/' + run + '/previous/');
  // upload_files crea su destino. Preparamos cada nivel en orden sin asumir creación recursiva.
  await upload(work, [['site.txt', host]]);
  await upload(backup, [['commit.txt', sha]]);
  await upload(next, [['ready.txt', sha]]);

  // La versión de cPanel determina qué método y formato de ruta admite.
  // No incluimos en los registros ni rutas de la cuenta ni respuestas del servidor.
  const relative = path => posix.relative(home, path);
  const moveUapi = (from, to, name) => api('Fileman/move_file', {
    source: relative(from + '/' + name), destination: relative(to + '/' + name),
  });
  async function moveApi2(from, to, name, op = 'move') {
    const { cpanelresult: result } = await call('/json-api/cpanel', {
      cpanel_jsonapi_apiversion: 2, cpanel_jsonapi_module: 'Fileman', cpanel_jsonapi_func: 'fileop',
      cpanel_jsonapi_user: user, op, doubledecode: 1,
      sourcefiles: from + '/' + name, destfiles: op === 'rename' ? to + '/' + name : to,
    });
    const entry = result?.data?.[0];
    if (+entry?.result === 1 && +result?.event?.result === 1) return;
    if (await moved(from, to, name)) return;
    const detail = String(entry?.err || result?.error || '');
    const reason = /permission|denied|privilege/i.test(detail) ? 'permisos'
      : /no such|not exist|not found/i.test(detail) ? 'ruta inexistente'
      : /already exists/i.test(detail) ? 'destino ocupado'
      : !entry ? 'sin resultado' : 'operación rechazada';
    throw new Error('cPanel rechazó el traslado (' + reason + ').');
  }
  async function moved(from, to, name) {
    const source = (await list(posix.resolve(home, from))).has(name);
    const destination = (await list(posix.resolve(home, to))).has(name);
    if (source === destination) throw new Error('No se pudo verificar el traslado entre carpetas.');
    return destination;
  }
  // Probar solo con el marcador privado. No probar un segundo método si ya se movió.
  let move;
  for (const [method, candidate] of [
    ['UAPI', moveUapi],
    ['API 2 move', moveApi2],
    ['API 2 rename', (from, to, name) => moveApi2(from, to, name, 'rename')],
    ['API 2 relativa', (from, to, name) => moveApi2(relative(from), relative(to), name)],
  ]) {
    try {
      await candidate(next, backup, 'ready.txt');
    } catch (error) {
      const reason = error.message.startsWith('cPanel rechazó') ? error.message : 'Sin confirmación.';
      report('Prueba de traslado ' + method + ' — ' + reason);
    }
    if (await moved(next, backup, 'ready.txt')) {
      report('Traslado verificado con ' + method + '.');
      move = candidate;
      break;
    }
  }
  if (!move) throw new Error('No se pudo preparar el respaldo. El sitio sigue intacto.');
  // Verificar también los directorios antes de tocar el sitio.
  await upload(next + '/probe', [['check.txt', sha]]);
  await move(next, work, 'probe');
  if (!(await moved(next, work, 'probe')) || !(await list(work + '/probe')).has('check.txt')) {
    throw new Error('No se pudo verificar el traslado de una carpeta de prueba.');
  }

  // Cada versión apunta a su archivo privado para que el respaldo siga funcionando.
  // Ni el artefacto de Actions ni los archivos públicos contienen la dirección.
  if (production) {
    const mailFile = randomUUID() + '.txt';
    await upload(home + '/.avt-mail', [[mailFile, recipient]]);
    const php = files.get('contact.php').toString().replace(mailMarker, "const AVT_MAIL_FILE = '" + mailFile + "';")
      .replace('const AVT_ISOLATED = false;', 'const AVT_ISOLATED = ' + Boolean(isolated) + ';');
    files = new Map(files).set('contact.php', Buffer.from(php));
    // Las peticiones internas ya terminaron con [END]. Denegar el acceso por el nombre de la carpeta.
    if (isolated) files.set('.htaccess', Buffer.from(files.get('.htaccess').toString() + '\nRewriteEngine On\nRewriteRule ^ - [F,L]\n'));
  }
  const folders = new Map([['.', []]]);
  const replace = new Set();
  for (const [name, content] of files) {
    if (!isolated && config.includes(name) && existing.has(name) && !(production && name === 'contact.php')) continue;
    const dir = posix.dirname(name);
    for (let parent = dir; !folders.has(parent); parent = posix.dirname(parent)) {
      folders.set(parent, []);
    }
    folders.get(dir).push([posix.basename(name), content]);
    replace.add(name.split('/')[0]);
  }
  for (const dir of [...folders.keys()].sort()) {
    const target = posix.join(next, dir);
    const entries = folders.get(dir);
    if (!entries.length && dir !== '.') {
      // Directorio que solo contiene subdirectorios. El marcador queda fuera del paquete.
      const marker = 'dir-' + randomUUID() + '.txt';
      await upload(target, [[marker, dir]]);
      await move(target, work, marker);
    }
    for (let i = 0; i < entries.length; i += 8) await upload(target, entries.slice(i, i + 8));
  }

  function publicURL(name) {
    return new URL(name.replace(/index\.html$/, ''), 'https://' + host + '/');
  }
  async function verify(name, versioned = true) {
    const url = publicURL(name);
    for (let i = 0; i < 3; i++) {
      // Una consulta al SHA antes de activar la entrega puede haber guardado la página anterior.
      if (versioned) url.searchParams.set('v', sha + '-' + randomUUID());
      try {
        const res = await request(url, { signal: AbortSignal.timeout(20000), redirect: 'error' });
        if (res.ok && files.get(name).equals(Buffer.from(await res.arrayBuffer()))) return;
      } catch { /* Reintentar una lectura sin repetir ningún cambio. */ }
      if (i < 2) await delay(1000);
    }
    throw new Error('No se pudo verificar por HTTPS: ' + name);
  }

  // La portada se cambia al final. Los archivos ajenos quedan intactos.
  const undo = [];
  const routing = work + '/routing';
  if (isolated) {
    const rules = scopedConfig(previousRules, release, files);
    await upload(routing, [['.htaccess', rules]]);
    const read = async (dir, file) => (await api('Fileman/get_file_content', { dir, file })).content;
    const latest = await api('DomainInfo/domains_data', { format: 'list' });
    if (!Array.isArray(latest) || layout(latest) !== layout(domains) ||
        await read(routing, '.htaccess') !== rules || await read(root, '.htaccess') !== previousRules ||
        await read(root, 'index.html') !== current.content) {
      throw new Error('Cambió el destino o no se pudo validar la configuración aislada.');
    }
  }
  async function transfer(from, to, name) {
    try {
      await move(from, to, name);
    } catch (error) {
      // Una respuesta puede perderse aunque cPanel haya efectuado el traslado.
      if (!(await list(from)).has(name) && (await list(to)).has(name)) undo.push([to, from, name]);
      throw error;
    }
    undo.push([to, from, name]);
  }
  try {
    if (isolated) {
      await transfer(work, root, release);
      await transfer(root, backup, '.htaccess');
      await transfer(routing, root, '.htaccess');
    } else {
      replace.delete('index.html');
      for (const name of [...replace, 'index.html']) {
        if (existing.has(name)) await transfer(root, backup, name);
        await transfer(next, root, name);
      }
    }
    const publicFiles = [...covers, ...[...files.keys()].filter(key => !covers.includes(key) && !config.includes(key))];
    // La verificación pública comparte el servidor con cPanel. Evitar ráfagas durante la activación.
    const batchSize = production ? 1 : 4;
    for (let i = 0; i < publicFiles.length; i += batchSize) {
      if (production && request === fetch) await delay(1000);
      await Promise.all(publicFiles.slice(i, i + batchSize).map(name => verify(name)));
    }
    if (production) {
      if (isolated) {
        const previous = await api('Fileman/get_file_content', { dir: root, file: 'index.html' });
        if (previous.content !== current.content) throw new Error('La portada de los alias cambió.');
        const www = new URL('https://www.avt.org.ar/?v=' + randomUUID());
        const res = await request(www, { redirect: 'manual', signal: AbortSignal.timeout(20000) });
        const canonicalRedirect = [301, 302, 307, 308].includes(res.status) && /^https:\/\/avt\.org\.ar\/(?:\?.*)?$/.test(res.headers.get('location'));
        if (!canonicalRedirect && !(res.ok && files.get('index.html').equals(Buffer.from(await res.arrayBuffer())))) {
          throw new Error('No se pudo verificar www.avt.org.ar. HTTP ' + res.status);
        }
        report('Portada de los alias intacta. Versión aislada verificada en avt.org.ar y www.');
      }
      // Solicitar una sesión comprueba PHP y su configuración sin enviar correo.
      const response = await request(publicURL('contact.php'), {
        method: 'POST', redirect: 'error', body: new URLSearchParams({ action: 'prepare' }), signal: AbortSignal.timeout(20000),
      });
      const session = await response.json().catch(() => null);
      if (!response.ok || session?.ok !== true || !/^[a-f0-9]{64}$/.test(session.token)) {
        throw new Error('No se pudo iniciar el formulario de producción. HTTP ' + response.status);
      }
      report('Formulario y configuración privada verificados sin enviar correo.');
    }
    if (!production && current.content.includes('Prevenir para llegar.') && !current.content.includes('demo-1/')) {
      for (const name of sections) if (existing.has(name)) await transfer(root, backup, name);
    }
    report('Portada, páginas y recursos verificados en https://' + host + '/');
  } catch (error) {
    const failures = [];
    for (const [from, to, name] of undo.reverse()) {
      try {
        if ((await list(to)).has(name)) throw new Error('El destino ya está ocupado.');
        await move(from, to, name);
      } catch { failures.push(name); }
    }
    if (failures.length) console.error('Revisar el respaldo para restaurar ' + failures.join(', '));
    throw error;
  }

  // El origen ya quedó validado. Una incidencia de caché no debe deshacer la instalación.
  if (production) {
    try {
      await checkProductionCache();
    } catch (error) {
      report('::error::La versión instalada sigue activa. Falló el control de caché. Revisá la causa antes de reintentar solo la renovación.');
      throw error;
    }
  }
}

if (import.meta.main) {
  const check = process.env.AVT_READ_ONLY === 'true';
  if (check && process.argv.length > 2) throw new Error('La prueba de solo lectura no acepta un paquete.');
  await deploy(check ? null : readPackage(process.argv[2], process.env.AVT_TARGET), process.env);
}
