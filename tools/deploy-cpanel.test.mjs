// Prueba la versión compilada contra un cPanel simulado. Nunca envía solicitudes a la red.
import test from 'node:test';
import assert from 'node:assert/strict';
import { posix } from 'node:path';
import { deploy, readPackage } from './deploy-cpanel.mjs';

const files = readPackage('dist');
const env = {
  GITHUB_REPOSITORY: 'julianlamanna/AVT', GITHUB_REF: 'refs/heads/dev', GITHUB_SHA: 'a'.repeat(40),
  CPANEL_USERNAME: 'demo', AVT_ACTIONS: 'test',
};
const home = '/home/demo';
const host = 'dev.avt.org.ar';
const root = home + '/' + host;
const prior = '<title>Prevenir para llegar. Llegar para vivir. | AVT</title> https://' + host + '/';
const initial = new Map([
  [root + '/index.html', prior], [root + '/assets/old.css', 'css'], [root + '/casos/index.html', 'casos'],
  [root + '/contact.php', 'configurado'], [root + '/.htaccess', 'ajustes de cPanel'],
  [root + '/.well-known/cert', 'cert'], [home + '/public_html/index.html', 'producción'],
]);

function hosting({ shared, legacy, fail, symlink, alias, mode, otherDomain } = {}) {
  const disk = new Map(initial);
  const folders = new Set([home]);
  async function request(url, options) {
    assert.equal(url.hostname, host);
    assert.equal(options.redirect, 'error');
    if (!url.port) {
      assert.equal(options.headers, undefined);
      const key = root + url.pathname + (url.pathname.endsWith('/') ? 'index.html' : '');
      return new Response(disk.get(key), { status: disk.has(key) ? 200 : 404 });
    }
    assert.equal(url.port, '2083');
    assert.equal(options.headers.Authorization, 'cpanel demo:test');
    const { dir, file, source, destination, sourcefiles, destfiles, op, doubledecode } = Object.fromEntries(url.searchParams);
    const ok = data => Response.json(legacy ? { status: 1, data } : { result: { status: 1, data } });
    switch (url.pathname) {
      case '/execute/DomainInfo/domains_data':
        assert.equal(url.searchParams.get('format'), 'list');
        return ok([
          { parked_with_https_redirects: [] },
          { type: 'sub_domain', domain: host, documentroot: root, homedir: home, serveralias: alias ? 'avt.org.ar' : 'www.' + host },
          { domain: 'www.' + host, documentroot: root, homedir: home },
          { domain: 'avt.org.ar', documentroot: shared ? root : home + '/public_html' },
          ...(otherDomain ? [{ domain: 'example.org', documentroot: home + '/other' }] : []),
        ]);
      case '/execute/Fileman/list_files': {
        const entries = new Map();
        for (const path of disk.keys()) {
          if (!path.startsWith(dir + '/')) continue;
          const parts = path.slice(dir.length + 1).split('/');
          entries.set(parts[0], symlink && parts[0] === 'assets' ? 'link' : parts.length === 1 ? 'file' : 'dir');
        }
        return ok({ files: [...entries].map(([file, type]) => ({ file, type })) });
      }
      case '/execute/Fileman/get_file_content':
        return ok({ content: disk.get(dir + '/' + file).toString() });
      case '/execute/Fileman/upload_files': {
        assert.ok(dir.startsWith(home + '/.avt-'));
        assert.ok(folders.has(posix.dirname(dir)), 'Falta la carpeta padre de ' + dir);
        folders.add(dir);
        const uploads = [...options.body.values()];
        for (const upload of uploads) disk.set(dir + '/' + upload.name, Buffer.from(await upload.arrayBuffer()));
        return ok({ failed: 0, succeeded: uploads.length });
      }
      case '/json-api/cpanel':
      case '/execute/Fileman/move_file': {
        if (legacy && source) return Response.json({ status: 0 });
        if (!source) {
          assert.equal(doubledecode, '1');
          if (mode === 'reject' || (mode === 'rename' && op !== 'rename')) return Response.json({cpanelresult:{data:[{result:0}]}});
          if (mode === 'relative' && sourcefiles.startsWith('/')) return Response.json({cpanelresult:{data:[{result:0}]}});
        }
        const from = posix.resolve(home, source ?? sourcefiles);
        const target = posix.resolve(home, destination ?? destfiles);
        const to = source || op === 'rename' ? posix.dirname(target) : target;
        if (source || op === 'rename') assert.equal(posix.basename(target), posix.basename(from));
        const activate = from.endsWith('/next/index.html') && to === root;
        if (fail === 'rejected' && activate) return Response.json({ status: 0 });
        const matched = [...disk.keys()].filter(path => path === from || path.startsWith(from + '/'));
        assert.ok(matched.length);
        for (const path of matched) {
          const target = to + '/' + posix.basename(from) + path.slice(from.length);
          assert.ok(!disk.has(target));
          disk.set(target, disk.get(path));
          disk.delete(path);
        }
        if (fail === 'disconnect' && activate) throw new Error('Conexión interrumpida');
        if (source) return ok({});
        return Response.json({ cpanelresult: { event: { result: 1 }, data: mode === 'no-result' ? [] : [{ result: 1 }] } });
      }
      default: assert.fail('Solicitud inesperada a ' + url.pathname);
    }
  }
  return { disk, request };
}

for (const mode of ['UAPI', 'API 2', 'rename', 'no-result', 'relative']) {
  test('Actualiza solo la demo, mantiene la configuración y respalda la versión anterior con ' + mode, async () => {
    const { disk, request } = hosting({ legacy: mode !== 'UAPI', mode });
    await deploy(files, env, request, () => {});
    assert.deepEqual(disk.get(root + '/index.html'), files.get('index.html'));
    assert.ok(!disk.has(root + '/casos/index.html'));
    assert.ok(![...disk.keys()].some(key => key.startsWith(root + '/') && key.includes('/dir-')));
    assert.ok([...disk.keys()].some(key => key.endsWith('/previous/index.html') && disk.get(key) === prior));
    for (const [key, entry] of [...initial].slice(3)) assert.equal(disk.get(key), entry);
    await deploy(files, env, request, () => {});
  });
}
test('Si no hay un traslado válido, conserva el sitio anterior', async () => {
  const { disk, request } = hosting({ legacy: true, mode: 'reject' });
  await assert.rejects(deploy(files, env, request, () => {}), /preparar el respaldo/);
  assert.deepEqual(new Map([...disk].filter(([key]) => !key.startsWith(home + '/.avt-'))), initial);
});
test('La verificación evita una copia guardada antes de activar el mismo commit', async () => {
  const { request } = hosting();
  const cached = async (url, options) => {
    if (url.pathname === '/demo-1/nosotros/' && (!url.search || url.searchParams.get('v') === env.GITHUB_SHA)) {
      return new Response(prior);
    }
    return request(url, options);
  };
  await deploy(files, env, cached, () => {});
});
test('El modo de caché verifica el origen y renueva una sola vez sin escribir archivos', async () => {
  const { disk, request } = hosting();
  await deploy(files, env, request, () => {});
  const before = new Map(disk);
  let clears = 0;
  let stale;
  const cached = async (url, options) => {
    if (url.pathname === '/execute/NginxCaching/clear_cache') {
      clears++;
      stale = null;
      return Response.json({status:1});
    }
    if (!url.search && url.pathname === stale) return new Response(prior);
    return request(url, options);
  };
  for (const path of ['/', '/demo-1/nosotros/']) {
    stale = path;
    const beforeClear = clears;
    for (let i = 0; i < 2; i++) await deploy(files, { ...env, AVT_SOLO_CACHE: 'true' }, cached, () => {});
    assert.equal(clears, beforeClear + 1);
  }
  assert.deepEqual(disk, before);
});
test('La revisión de caché se detiene ante una versión anterior o una cuenta compartida', async () => {
  for (const otherDomain of [true, false]) {
    const { disk, request } = hosting({ otherDomain });
    await assert.rejects(deploy(files, { ...env, AVT_SOLO_CACHE: 'true' }, request, () => {}), /No se modificó la caché/);
    assert.deepEqual(disk, initial);
  }
});
test('Rechaza una raíz compartida, enlaces simbólicos y otras ramas', async () => {
  for (const params of [{ shared: true }, { alias: true }, { symlink: true }, { otherBranch: true }]) {
    const { disk, request } = hosting(params);
    const config = params.otherBranch ? { ...env, GITHUB_REF: 'refs/heads/main' } : env;
    await assert.rejects(deploy(files, config, request, () => {}), /directorio exclusivo|Tipo inesperado|rama dev/);
    assert.deepEqual(disk, initial);
  }
});
test('Restaura la versión anterior si la activación falla o se pierde la respuesta', async () => {
  for (const fail of ['rejected', 'disconnect']) {
    const { disk, request } = hosting({ fail });
    await assert.rejects(deploy(files, env, request, () => {}), /rechazó|interrumpida/);
    assert.deepEqual(new Map([...disk].filter(([key]) => !key.startsWith(home + '/.avt-'))), initial);
  }
});
