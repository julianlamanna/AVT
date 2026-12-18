import { randomUUID } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const host = 'dev.avt.org.ar';
const panel = 'https://' + host + ':2083';
const covers = ['demo-1/index.html', 'demo-2/index.html', 'index.html'];
const config = ['.htaccess', 'contact.php'];
const legacy = ['casos', 'contacto', 'eventos', 'nosotros', 'notas', 'prevencion', 'privacidad', 'terminos'];

// El paquete completo se valida antes de entregarlo a GitHub y de nuevo al descargarlo.
export function readPackage(dir) {
  const files = new Map();
  function visit(folder) {
    for (const item of readdirSync(join(dir, folder), { withFileTypes: true })) {
      const key = posix.join(folder, item.name);
      if (key !== '.htaccess' && !/^[\w-][\w.-]*$/.test(item.name)) throw new Error('Nombre no permitido en dist.');
      if (item.isDirectory()) visit(key);
      else if (item.isFile() && /^(?:\.htaccess|contact\.php|index\.html|demo-[12]\/(?:[\w-]+\/)*index\.html|(?:assets|_astro)\/.+\.(?:js|css|webp|svg|woff2?|ttf|jpg|jpeg|png|txt))$/.test(key)) {
        files.set(key, readFileSync(join(dir, key)));
      } else throw new Error('Archivo no permitido en dist: ' + key);
    }
  }
  visit('');
  if (![...covers, ...config].every(key => files.get(key)?.length) || !files.has('assets/images/avt-horizontal.svg')) {
    throw new Error('Faltan archivos esenciales en el paquete de AVT.');
  }
  return files;
}

export async function deploy(files, env, request = fetch, report = console.log) {
  const { CPANEL_USERNAME: user, AVT_ACTIONS: token, GITHUB_REPOSITORY, GITHUB_REF, GITHUB_SHA: sha } = env;
  if (GITHUB_REPOSITORY !== 'julianlamanna/AVT' || GITHUB_REF !== 'refs/heads/dev' || !/^[a-f0-9]{40}$/.test(sha)) {
    throw new Error('Se necesita un commit de la rama dev de julianlamanna/AVT.');
  }
  if (!user || !/^[a-z0-9_-]+$/.test(user) || !token) throw new Error('Configurá los secretos CPANEL_USERNAME y AVT_ACTIONS.');

  async function call(path, params, body) {
    const url = new URL(path, panel);
    url.search = new URLSearchParams(params);
    const res = await request(url, {
      method: body ? 'POST' : 'GET', body, redirect: 'error', signal: AbortSignal.timeout(45000),
      headers: { Authorization: 'cpanel ' + user + ':' + token, Accept: 'application/json' },
    });
    if (!res.ok) throw new Error(`cPanel respondió HTTP ${res.status} en ${path}.`);
    return res.json();
  }
  async function api(method, params, body) {
    const reply = await call('/execute/' + method, params, body);
    const result = reply.result ?? reply;
    if (result.status !== 1 || result.errors?.length) throw new Error('cPanel rechazó ' + method + '.');
    return result.data;
  }
  async function list(dir) {
    const data = await api('Fileman/list_files', { dir, show_hidden: 1 });
    const rows = Array.isArray(data) ? data : [...(data.dirs || []), ...(data.files || [])];
    return new Map(rows.map(row => [row.file, row.type]));
  }
  async function upload(dir, batch) {
    const body = new FormData();
    batch.forEach(([name, content], i) => body.append('file-' + i, new Blob([content]), name));
    const data = await api('Fileman/upload_files', { dir, overwrite: 0 }, body);
    if (+data.failed !== 0 || +data.succeeded !== batch.length) throw new Error('Carga incompleta en la carpeta de preparación.');
  }

  // Solo se admite el directorio de desarrollo dedicado que figura en el manifiesto original.
  const domains = await api('DomainInfo/domains_data', { format: 'list' });
  if (!Array.isArray(domains)) throw new Error('cPanel no devolvió la lista de dominios de la cuenta.');
  const dev = domains.find(row => row.domain === host);
  const home = dev?.homedir;
  const root = home + '/' + host;
  const shared = domains.some(row => {
    if (!row.documentroot) return false;
    const other = posix.resolve('/', row.documentroot);
    if (other !== root) return other.startsWith(root + '/') || root.startsWith(other + '/');
    const aliases = String(row.serveralias || '').toLowerCase().split(/\s+/);
    return ![host, 'www.' + host].includes(row.domain) || aliases.includes('avt.org.ar') || aliases.includes('www.avt.org.ar');
  });
  if (!/^\/home\d*\/[\w-]+$/.test(home) || posix.basename(home) !== user || dev.documentroot !== root || shared ||
      (await list(home)).get(host) !== 'dir') throw new Error('No se pudo confirmar un directorio exclusivo para ' + host + '.');
  const existing = await list(root);
  for (const name of [...legacy, ...config, 'assets', '_astro', 'demo-1', 'demo-2', 'index.html']) {
    const expected = name.includes('.') ? 'file' : 'dir';
    if (existing.has(name) && existing.get(name) !== expected) throw new Error('Tipo inesperado en el destino: ' + name);
  }
  const current = await api('Fileman/get_file_content', { dir: root, file: 'index.html' });
  if (!current.content?.includes('AVT') || !(current.content.includes('https://' + host + '/') ||
      (current.content.includes('demo-1/') && current.content.includes('demo-2/')))) {
    throw new Error('No se reconoció la portada anterior de AVT. No se modificó el servidor.');
  }

  // Una revisión de caché nunca prepara ni traslada archivos. Solo se permite
  // en una cuenta de AVT y con la versión esperada ya presente en el origen.
  if (env.AVT_SOLO_CACHE === 'true') {
    const isAVT = domain => /(^|\.)avt\.org\.ar$/i.test(domain);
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
  const next = work + '/next';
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
  // Verificar también los directorios antes de tocar el subdominio.
  await upload(next + '/probe', [['check.txt', sha]]);
  await move(next, work, 'probe');
  if (!(await moved(next, work, 'probe')) || !(await list(work + '/probe')).has('check.txt')) {
    throw new Error('No se pudo verificar el traslado de una carpeta de prueba.');
  }

  // Las configuraciones del servidor ya instaladas se conservan tal como están.
  const folders = new Map([['.', []]]);
  const replace = new Set();
  for (const [name, content] of files) {
    if (config.includes(name) && existing.has(name)) continue;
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

  // Primero se preparan ambas demos, luego se cambia la portada. Los archivos ajenos quedan intactos.
  const undo = [];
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
    replace.delete('index.html');
    for (const name of [...replace, 'index.html']) {
      if (existing.has(name)) await transfer(root, backup, name);
      await transfer(next, root, name);
    }
    await Promise.all(covers.map(name => verify(name)));
    const publicFiles = [...files.keys()].filter(key => !covers.includes(key) && !config.includes(key));
    for (let i = 0; i < publicFiles.length; i += 4) await Promise.all(publicFiles.slice(i, i + 4).map(name => verify(name)));
    if (current.content.includes('Prevenir para llegar.') && !current.content.includes('demo-1/')) {
      for (const name of legacy) if (existing.has(name)) await transfer(root, backup, name);
    }
    report('Selector, páginas y recursos verificados en https://' + host + '/');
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
}

if (import.meta.main) await deploy(readPackage(process.argv[2]), process.env);
