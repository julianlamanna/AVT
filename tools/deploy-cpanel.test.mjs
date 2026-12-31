// Prueba la versión compilada contra un cPanel simulado. Nunca envía solicitudes a la red.
import test from 'node:test';
import assert from 'node:assert/strict';
import { posix } from 'node:path';
import { deploy, readPackage } from './deploy-cpanel.mjs';
import { aliasSignature, fingerprint } from './production-routing.mjs';

const target = process.env.AVT_TARGET ?? 'production';
const production = target === 'production';
const files = readPackage(process.env.AVT_TEST_DIR ?? 'dist', target);
const host = production ? 'avt.org.ar' : 'dev.avt.org.ar';
const branch = production ? 'main' : 'dev';
const env = {
  GITHUB_REPOSITORY: 'julianlamanna/AVT', GITHUB_REF: 'refs/heads/' + branch, GITHUB_SHA: 'a'.repeat(40),
  GITHUB_EVENT_NAME: 'workflow_dispatch', AVT_TARGET: target, AVT_CONFIRM: production ? host : undefined,
  CPANEL_USERNAME: 'demo', AVT_ACTIONS: 'test',
  AVT_PROD_CONTACT_EMAIL: production ? 'prueba@example.org' : undefined,
};
const home = '/home/demo';
const root = home + '/' + (production ? 'public_html' : host);
const otherHost = production ? 'dev.avt.org.ar' : 'avt.org.ar';
const otherRoot = home + '/' + (production ? otherHost : 'public_html');
const prior = '<title>Prevenir para llegar. Llegar para vivir. | AVT</title> https://' + host + '/';
const initial = new Map([
  [root + '/index.html', prior], [root + '/assets/old.css', 'css'], [root + '/casos/index.html', 'casos'],
  [root + '/contact.php', production ? "const AVT_MAIL_FILE = '01234567-89ab-cdef-0123-456789abcdef.txt';" : 'configurado'], [root + '/.htaccess', 'ajustes de cPanel'],
  [root + '/.well-known/cert', 'cert'], [otherRoot + '/index.html', 'otro sitio'], [root + '/cgi-bin/extra', 'externo'],
]);

function hosting({ shared, nested, wrongRoot, legacy, fail, symlink, alias, mode, otherDomain, scoped } = {}) {
  const disk = new Map(initial);
  const folders = new Set([home]);
  async function request(url, options) {
    assert.ok(url.hostname === host || (scoped && !url.port && url.hostname === 'www.' + host));
    assert.equal(options.redirect, url.hostname === 'www.' + host ? 'manual' : 'error');
    if (!url.port) {
      assert.equal(options.headers, undefined);
      if (url.pathname === '/contact.php') {
        assert.equal(options.method, 'POST');
        assert.equal(options.body.toString(), 'action=prepare');
        return fail === 'form' ? new Response('', { status: 503 }) : Response.json({ ok: true, token: 'b'.repeat(64) });
      }
      const release = scoped ? disk.get(root + '/.htaccess').toString().match(/ (avt-site-[\da-f-]{36})\/index\.html \[END\]/)?.[1] : null;
      if (scoped) assert.ok(release);
      const key = root + (release ? '/' + release : '') + url.pathname + (url.pathname.endsWith('/') ? 'index.html' : '');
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
          { type: production ? 'main_domain' : 'sub_domain', domain: host, documentroot: wrongRoot ? home + '/other' : root,
            homedir: home, serveralias: typeof alias === 'string' ? alias : alias ? otherHost : 'www.' + host },
          { domain: 'www.' + host, documentroot: root, homedir: home },
          { domain: otherHost, documentroot: shared ? root : nested ? root + '/subdomain' : otherRoot },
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
  test('Actualiza solo ' + host + ', mantiene la configuración y respalda la versión anterior con ' + mode, async () => {
    const { disk, request } = hosting({ legacy: mode !== 'UAPI', mode });
    await deploy(files, env, request, () => {});
    assert.deepEqual(disk.get(root + '/index.html'), files.get('index.html'));
    if (production) assert.deepEqual(disk.get(root + '/casos/index.html'), files.get('casos/index.html'));
    else assert.ok(!disk.has(root + '/casos/index.html'));
    assert.ok(![...disk.keys()].some(key => key.startsWith(root + '/') && key.includes('/dir-')));
    assert.ok([...disk.keys()].some(key => key.endsWith('/previous/index.html') && disk.get(key) === prior));
    for (const [key, entry] of [...initial].slice(production ? 4 : 3)) assert.equal(disk.get(key), entry);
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
  let clears = 0;
  const cached = async (url, options) => {
    if (url.pathname === '/execute/NginxCaching/clear_cache') {
      clears++;
      return Response.json({ status: 1 });
    }
    if (url.pathname === (production ? '/nosotros/' : '/demo-1/nosotros/') &&
        ((!url.search && !clears) || url.searchParams.get('v') === env.GITHUB_SHA)) {
      return new Response(prior);
    }
    return request(url, options);
  };
  await deploy(files, env, cached, () => {});
  assert.equal(clears, production ? 1 : 0);
});
if (!production) test('El modo de caché verifica el origen y renueva una sola vez sin escribir archivos', async () => {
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
if (!production) test('La revisión de caché se detiene ante una versión anterior o una cuenta compartida', async () => {
  for (const otherDomain of [true, false]) {
    const { disk, request } = hosting({ otherDomain });
    await assert.rejects(deploy(files, { ...env, AVT_SOLO_CACHE: 'true' }, request, () => {}), /No se modificó la caché/);
    assert.deepEqual(disk, initial);
  }
});
test('Rechaza una raíz compartida, enlaces simbólicos y otras ramas', async () => {
  for (const params of [{ shared: true }, { nested: true }, { wrongRoot: true }, { alias: true }, { symlink: true }, { otherBranch: true }]) {
    const { disk, request } = hosting(params);
    const config = params.otherBranch ? { ...env, GITHUB_REF: 'refs/heads/' + (production ? 'dev' : 'main') } : env;
    await assert.rejects(deploy(files, config, request, () => {}), /directorio exclusivo|Tipo inesperado|rama dev|rama main/);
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

if (production) {
  const check = { ...env, AVT_READ_ONLY: 'true', AVT_CONFIRM: undefined, AVT_PROD_CONTACT_EMAIL: undefined };
  test('Aísla la versión de AVT, preserva la portada de los alias y recupera las reglas anteriores ante un fallo', async () => {
    const alias = 'www.avt.org.ar otra.example www.otra.example';
    const original = '<title>Portada anterior</title>';
    const policy = { aliases: aliasSignature(alias.split(' ')), index: fingerprint(original) };
    for (const fail of [null, 'form']) {
      const { disk, request } = hosting({ scoped: true, alias, fail });
      for (const path of ['contact.php', 'casos/index.html', 'assets/old.css']) disk.delete(root + '/' + path);
      disk.set(root + '/index.html', original);
      const before = new Map(disk);
      const run = (read = false, checks = policy) => deploy(read ? null : files, read ? check : env, request, () => {}, checks);
      await assert.rejects(run(false, { ...policy, aliases: 'distintos' }), /directorio exclusivo/);
      await assert.rejects(run(false, { ...policy, index: 'distinto' }), /portada o las carpetas/);
      await run(true);
      await assert.rejects(deploy(null, { ...check, AVT_REQUIRE_ACTIVE: 'true' }, request, () => {}, policy), /versión activa/);
      assert.deepEqual(disk, before);
      if (fail) {
        await assert.rejects(run(), /iniciar el formulario/);
        assert.deepEqual(new Map([...disk].filter(([key]) => !key.startsWith(home + '/.avt-'))), before);
        continue;
      }
      for (let i = 0; i < 2; i++) {
        await run();
        await deploy(null, { ...check, AVT_REQUIRE_ACTIVE: 'true' }, request, () => {}, policy);
        assert.equal(disk.get(root + '/index.html'), original);
        assert.ok(!disk.has(root + '/contact.php'));
        const rules = disk.get(root + '/.htaccess').toString();
        assert.ok(rules.startsWith('ajustes de cPanel\n'));
        assert.equal(rules.split('# BEGIN AVT scoped site').length, 2);
        assert.ok(!rules.includes('otra.example'));
        const folder = rules.match(/ (avt-site-[\da-f-]{36})\/index\.html \[END\]/)[1];
        assert.match(disk.get(root + '/' + folder + '/contact.php').toString(), /const AVT_ISOLATED = true;/);
        assert.match(disk.get(root + '/' + folder + '/.htaccess').toString(), /RewriteRule \^ - \[F,L\]/);
        assert.ok([...disk.keys()].some(key => key.endsWith('/previous/.htaccess')));
      }
      const snapshot = new Map(disk);
      let clears = 0;
      let stalePath;
      const cached = async (url, options) => {
        if (url.pathname === '/execute/NginxCaching/clear_cache') {
          clears++;
          stalePath = null;
          return Response.json({ status: 1 });
        }
        if (!url.port && url.hostname === host && url.pathname === stalePath && !url.search) return new Response(original);
        return request(url, options);
      };
      const refresh = { ...env, AVT_CONFIRM: 'renovar-cache-avt.org.ar', AVT_PROD_CONTACT_EMAIL: undefined };
      await assert.rejects(deploy(null, { ...check, AVT_CONFIRM: refresh.AVT_CONFIRM }, cached, () => {}, policy), /solo lectura/);
      await assert.rejects(deploy(files, refresh, (url, options) => url.port ? cached(url, options) : new Response(original), () => {}, policy), /origen no coincide/);
      const wrongTeam = (url, options) => url.pathname === '/nosotros/' && url.search ? new Response(original) : cached(url, options);
      await assert.rejects(deploy(files, refresh, wrongTeam, () => {}, policy), /origen no coincide/);
      const unavailable = (url, options) => url.pathname === '/nosotros/' && !url.search ? new Response('', { status: 503 }) : cached(url, options);
      await assert.rejects(deploy(files, refresh, unavailable, () => {}, policy), /HTTP 503/);
      assert.equal(clears, 0);
      for (const path of ['/', '/nosotros/']) {
        stalePath = path;
        const beforeRefresh = clears;
        await deploy(files, refresh, cached, () => {}, policy);
        assert.equal(clears, beforeRefresh + 1);
        await deploy(files, refresh, cached, () => {}, policy);
        assert.equal(clears, beforeRefresh + 1);
      }
      assert.deepEqual(disk, snapshot);
    }
  });

  test('Renueva una sola vez tras confirmar varias copias anteriores en la producción con alias', async () => {
    const alias = 'www.avt.org.ar otra.example www.otra.example';
    const original = '<title>Portada anterior</title>';
    const policy = { aliases: aliasSignature(alias.split(' ')), index: fingerprint(original) };
    const { disk, request } = hosting({ scoped: true, alias });
    for (const path of ['contact.php', 'casos/index.html', 'assets/old.css']) disk.delete(root + '/' + path);
    disk.set(root + '/index.html', original);
    const article = 'notas/prueba/index.html';
    const pkg = new Map(files).set(article, Buffer.from('<link rel="canonical" href="https://avt.org.ar/notas/prueba/">'));
    pkg.set('assets/css/prueba-cache.css', Buffer.from('body {}'));
    const stale = ['avt.org.ar/nosotros/', 'avt.org.ar/notas/prueba/', 'avt.org.ar/assets/css/prueba-cache.css', 'www.avt.org.ar/'];
    const reads = new Map(stale.map(path => [path, []]));
    let clears = 0;
    const cached = async (url, options) => {
      if (url.pathname === '/execute/NginxCaching/clear_cache') {
        clears++;
        return Response.json({ status: 1 });
      }
      const history = reads.get(url.hostname + url.pathname);
      if (history) {
        history.push(url.search ? 'origen' : clears ? 'renovada' : 'pública');
        if (!url.search && !clears) return new Response(prior);
      }
      return request(url, options);
    };
    await deploy(pkg, env, cached, () => {}, policy);
    assert.equal(clears, 1);
    for (const history of reads.values()) assert.deepEqual(history, ['origen', 'pública', 'origen', 'pública', 'renovada']);
    assert.equal(disk.get(root + '/index.html'), original);
    assert.equal(disk.get(otherRoot + '/index.html'), 'otro sitio');
  });

  test('Detecta la URL de estilo con versión fija aunque la dirección sin parámetros esté actualizada', async () => {
    const { request } = hosting();
    const style = '<link rel="stylesheet" href="/assets/css/original.css?v=77">';
    const pkg = new Map(files).set('index.html', Buffer.from(files.get('index.html').toString() + style + style));
    let clears = 0;
    let reads = 0;
    const cached = async (url, options) => {
      if (url.pathname === '/execute/NginxCaching/clear_cache') {
        clears++;
        return Response.json({ status: 1 });
      }
      if (url.pathname === '/assets/css/original.css' && url.search === '?v=77') {
        reads++;
        if (!clears) return new Response('estilo anterior');
      }
      return request(url, options);
    };
    await deploy(pkg, env, cached, () => {});
    assert.equal(clears, 1);
    assert.equal(reads, 3);
  });

  test('Mantiene la caché vigente y la que se actualiza sola antes de confirmar', async () => {
    for (const transient of [false, true]) {
      const { request } = hosting();
      let reads = 0;
      const cached = async (url, options) => {
        if (url.pathname === '/nosotros/' && !url.search && ++reads === 1 && transient) return new Response(prior);
        return request(url, options); // El simulador rechaza cualquier purga inesperada.
      };
      await deploy(files, env, cached, () => {});
      assert.equal(reads, transient ? 2 : 1);
    }
  });

  test('No purga por errores, un origen diferente o dominios no previstos, ni revierte un origen válido', async () => {
    for (const [fault, reason] of [
      ['http', /HTTP 503/], ['timeout', /tiempo agotado/], ['origin', /origen no coincide/],
      ['account', /otros dominios/], ['newAlias', /Cambió la configuración/], ['rejected', /rechazó NginxCaching/], ['persistent', /Sigue desactualizada/],
    ]) {
      const { disk, request } = hosting({ otherDomain: fault === 'account' });
      let clears = 0;
      let reads = 0;
      const cached = async (url, options) => {
        if (url.pathname === '/execute/NginxCaching/clear_cache') {
          clears++;
          return Response.json({ status: fault === 'rejected' ? 0 : 1 });
        }
        if (fault === 'newAlias' && reads && url.pathname === '/execute/DomainInfo/domains_data') {
          const response = await request(url, options);
          const body = await response.json();
          body.result.data.find(row => row.domain === otherHost).serveralias = 'nuevo.example';
          return Response.json(body);
        }
        if (url.pathname === '/nosotros/') {
          if (url.search && reads && fault === 'origin') return new Response(prior);
          if (!url.search) {
            reads++;
            if (reads === 2 && fault === 'http') return new Response('', { status: 503 });
            if (reads === 2 && fault === 'timeout') throw new Error('tiempo agotado');
            return new Response(prior);
          }
        }
        return request(url, options);
      };
      const log = [];
      await assert.rejects(deploy(files, env, cached, line => log.push(line)), reason);
      assert.equal(clears, ['persistent', 'rejected'].includes(fault) ? 1 : 0);
      assert.match(log.join(' '), /versión instalada sigue activa/);
      assert.deepEqual(disk.get(root + '/nosotros/index.html'), files.get('nosotros/index.html'));
      assert.deepEqual(disk.get(root + '/index.html'), files.get('index.html'));
    }
  });

  test('Solo lectura autentica y reconoce el destino sin paquete ni operaciones de escritura', async () => {
    for (const fresh of [false, true]) {
      const { disk, request } = hosting();
      if (fresh) {
        for (const file of ['index.html', 'assets/old.css', 'casos/index.html', 'contact.php', '.htaccess']) disk.delete(root + '/' + file);
      }
      const before = new Map(disk);
      const log = [], calls = [];
      await deploy(null, check, (url, options) => {
        assert.equal(options.method, 'GET');
        assert.equal(options.body, undefined);
        calls.push([url.pathname, url.searchParams.get('dir'), url.searchParams.get('file')]);
        return request(url, options);
      }, line => log.push(line));
      assert.deepEqual(calls, [
        ['/execute/DomainInfo/domains_data', null, null],
        ['/execute/Fileman/list_files', home, null],
        ['/execute/Fileman/list_files', root, null],
        ...fresh ? [] : [
          ['/execute/Fileman/get_file_content', root, '.htaccess'],
          ['/execute/Fileman/get_file_content', root, 'contact.php'],
          ['/execute/Fileman/get_file_content', root, 'index.html'],
        ],
      ]);
      assert.deepEqual(disk, before);
      assert.match(log.join(' '), /Autenticación de cPanel correcta/);
      assert.match(log.join(' '), fresh ? /primera instalación/ : /Portada anterior de AVT reconocida/);
      assert.match(log.join(' '), fresh ? /No existe contact\.php/ : /Existe contact\.php/);
      assert.doesNotMatch(log.join(' '), /demo|test|Prevenir|ajustes de cPanel|configurado/);
    }
  });

  test('La prueba de conexión rechaza combinaciones ambiguas, otras ramas y secretos faltantes sin usar la red', async () => {
    let calls = 0;
    for (const override of [
      { AVT_TARGET: 'dev', GITHUB_REF: 'refs/heads/dev' }, { GITHUB_REF: 'refs/heads/feature/production' },
      { GITHUB_REPOSITORY: 'otro/AVT' }, { GITHUB_EVENT_NAME: 'push' }, { AVT_CONFIRM: host },
      { AVT_SOLO_CACHE: 'true' }, { AVT_READ_ONLY: 'yes' }, { CPANEL_USERNAME: '' }, { AVT_ACTIONS: '' },
    ]) {
      await assert.rejects(deploy(null, { ...check, ...override }, () => calls++), /lectura|rama|manual|desconocido|AVT_PROD/);
    }
    await assert.rejects(deploy(files, check, () => calls++), /lectura/);
    assert.equal(calls, 0);
  });

  test('No imprime credenciales, respuestas ni contenido privado al fallar la conexión', async () => {
    for (const reply of [
      () => { throw new Error('respuesta privada de red'); },
      () => new Response('respuesta privada', { status: 401 }),
      () => new Response('respuesta privada'),
      () => Response.json({ status: 0, errors: ['respuesta privada'] }),
    ]) {
      const log = [];
      await assert.rejects(deploy(null, check, reply, line => log.push(line)), error => {
        assert.match(error.message, /cPanel/);
        assert.doesNotMatch(error.stack, /respuesta privada|demo:test/);
        return true;
      });
      assert.deepEqual(log, []);
    }
  });

  test('La prueba de lectura detecta conflictos antes de instalar sin modificar el destino', async () => {
    for (const [name, value] of [
      ['index.html', 'Otra portada'], ['index.php', 'php'], ['demo-2/index.html', 'demo'],
      ['.htaccess', 'Header set X-Robots-Tag "noindex"'],
    ]) {
      const { disk, request } = hosting();
      disk.set(root + '/' + name, value);
      const before = new Map(disk);
      const log = [];
      await assert.rejects(deploy(null, check, request, line => log.push(line)), /portada|htaccess/);
      assert.match(log.join(' '), /Autenticación de cPanel correcta/);
      assert.deepEqual(disk, before);
    }
  });

  test('Admite los alias de servicio de AVT solo dentro del dominio principal', async () => {
    const { disk, request } = hosting({ alias: 'www.avt.org.ar.,mail.avt.org.ar cpanel.avt.org.ar' });
    await deploy(null, check, request, () => {});
    assert.deepEqual(disk, initial);
    await deploy(files, env, request, () => {});
    for (const alias of ['mail.avt.org.ar otro.example', '*.avt.org.ar', 'mail.avt.org.ar.ajeno.example', 'prensa.avt.org.ar']) {
      const blocked = hosting({ alias });
      await assert.rejects(deploy(files, env, blocked.request, () => {}), /directorio exclusivo/);
      assert.deepEqual(blocked.disk, initial);
    }
  });

  test('El diagnóstico clasifica alias y páginas de cortesía sin revelar información ni habilitar cambios', async () => {
    for (const [alias, pattern] of [['dev.avt.org.ar', /alias de desarrollo/], ['otro.example', /alias externo/]]) {
      const { disk, request } = hosting({ alias });
      const log = [];
      await assert.rejects(deploy(null, check, request, line => log.push(line)), /directorio exclusivo/);
      assert.match(log.join(' '), pattern);
      assert.ok(!log.join(' ').includes(alias));
      assert.deepEqual(disk, initial);
    }
    for (const [body, pattern] of [['/cgi-sys/defaultwebpage.cgi', /parece una portada/], ['otro sitio', /no presenta indicios/]]) {
      const { disk, request } = hosting();
      disk.set(root + '/index.html', body);
      const before = new Map(disk);
      const log = [];
      await assert.rejects(deploy(null, check, request, line => log.push(line)), /portada anterior/);
      assert.match(log.join(' '), pattern);
      assert.ok(!log.join(' ').includes(body));
      await assert.rejects(deploy(files, env, request, () => {}), /portada anterior/);
      assert.deepEqual(disk, before);
    }
  });

  test('Solo permite producción con confirmación manual, desde main y en el repositorio original', async () => {
    const noRequest = async () => assert.fail('No debería contactar al hosting');
    for (const override of [
      { GITHUB_REF: 'refs/heads/feature/production' }, { GITHUB_REPOSITORY: 'otro/AVT' },
      { GITHUB_EVENT_NAME: 'push' }, { GITHUB_EVENT_NAME: 'pull_request' },
      { AVT_CONFIRM: undefined }, { AVT_CONFIRM: 'dev.avt.org.ar' }, { AVT_SOLO_CACHE: 'true' },
      { AVT_TARGET: undefined }, { AVT_TARGET: 'otro', GITHUB_REF: 'refs/heads/dev' },
    ]) {
      await assert.rejects(deploy(files, { ...env, ...override }, noRequest), /rama|confirmación|Destino/);
    }
  });

  test('Rechaza paquetes mezclados, incompletos y con noindex antes de contactar a cPanel', async () => {
    const noRequest = async () => assert.fail('No debería contactar al hosting');
    const homePage = files.get('index.html').toString();
    for (const [name, value] of [
      ['demo-2/index.html', homePage], ['assets/css/demos.css', 'css'], ['assets/js/gallery.js', 'js'],
      ['assets/fonts/manrope-license.txt', 'texto'], ['.htaccess', 'Header set X-Robots-Tag "noindex"'],
      ['index.html', homePage + '<meta name="robots" content="noindex">'],
      ['index.html', homePage + '<a href="/demo-1/">Demo</a>'],
      ['index.html', homePage.replace('rel="canonical"', 'rel="alternate"')],
      ['contacto/index.html', ''], ['otros/index.html', homePage], ['assets/../externo.js', 'js'],
    ]) {
      const modified = new Map(files).set(name, Buffer.from(value));
      await assert.rejects(deploy(modified, env, noRequest), /no permitido|demostración|noindex|incorrecta|Faltan archivos/);
    }
  });

  test('Detiene la primera publicación ante una portada ajena, demos, directorios en uso o noindex', async () => {
    for (const [name, value] of [
      ['index.html', 'Otro sitio'], ['index.php', 'php'], ['demo-1/index.html', 'demo'],
      ['demo-2/index.html', 'demo'], ['.htaccess', 'Header set X-Robots-Tag "noindex"'], ['index.html', null],
    ]) {
      const { disk, request } = hosting();
      if (value === null) disk.delete(root + '/' + name);
      else disk.set(root + '/' + name, value);
      const before = new Map(disk);
      await assert.rejects(deploy(files, env, request, () => {}), /portada|htaccess/);
      assert.deepEqual(disk, before);
    }
  });

  test('Instala en una raíz nueva, preserva el certificado y mantiene dev aislado', async () => {
    const { disk, request } = hosting();
    for (const name of ['index.html', 'assets/old.css', 'casos/index.html', 'contact.php', '.htaccess']) {
      disk.delete(root + '/' + name);
    }
    await deploy(files, env, request, () => {});
    for (const [name, data] of files) if (name !== 'contact.php') assert.deepEqual(disk.get(root + '/' + name), data);
    const file = disk.get(root + '/contact.php').toString().match(/AVT_MAIL_FILE = '([a-f0-9-]+\.txt)'/)[1];
    assert.equal(disk.get(home + '/.avt-mail/' + file).toString(), env.AVT_PROD_CONTACT_EMAIL);
    for (const [key, data] of disk) if (key.startsWith(root + '/')) assert.ok(!data.includes(env.AVT_PROD_CONTACT_EMAIL));
    assert.equal(disk.get(root + '/.well-known/cert'), 'cert');
    assert.equal(disk.get(otherRoot + '/index.html'), 'otro sitio');
  });

  test('Rechaza un destinatario inválido o un script de correo ajeno y revierte si PHP no funciona', async () => {
    const { disk, request } = hosting({ fail: 'form' });
    for (const address of [undefined, '', 'invalid', 'uno@example.org\nBcc: dos@example.org']) {
      await assert.rejects(deploy(files, { ...env, AVT_PROD_CONTACT_EMAIL: address }, request, () => {}), /AVT_PROD_CONTACT_EMAIL/);
    }
    assert.deepEqual(disk, initial);
    await assert.rejects(deploy(files, env, request, () => {}), /iniciar el formulario/);
    assert.deepEqual(new Map([...disk].filter(([key]) => !key.startsWith(home + '/.avt-'))), initial);
    disk.set(root + '/contact.php', 'configurado manualmente');
    const before = new Map(disk);
    await assert.rejects(deploy(null, check, request, () => {}), /contact.php/);
    await assert.rejects(deploy(files, env, request, () => {}), /contact.php/);
    assert.deepEqual(disk, before);
  });

  test('Restaura la versión anterior si la página de una sección no coincide por HTTPS', async () => {
    const { disk, request } = hosting();
    const brokenSite = (url, options) => url.pathname === '/nosotros/' ? new Response('obsoleto') : request(url, options);
    await assert.rejects(deploy(files, env, brokenSite, () => {}), /verificar por HTTPS: nosotros/);
    assert.deepEqual(new Map([...disk].filter(([key]) => !key.startsWith(home + '/.avt-'))), initial);
  });
}
