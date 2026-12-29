import { randomUUID } from 'node:crypto';
import { setTimeout as wait } from 'node:timers/promises';

const origin = 'https://avt.org.ar/';
const pages = ['index.html', 'contacto/index.html'];
const networkCodes = new Set([
  'ETIMEDOUT', 'ECONNRESET', 'ECONNREFUSED', 'EAI_AGAIN', 'ENOTFOUND',
  'UND_ERR_CONNECT_TIMEOUT', 'UND_ERR_HEADERS_TIMEOUT', 'UND_ERR_BODY_TIMEOUT',
  'UND_ERR_SOCKET', 'CERT_HAS_EXPIRED', 'ERR_TLS_CERT_ALTNAME_INVALID',
]);

export async function checkLive(files, request = fetch, report = console.log) {
  if (!pages.every(name => files.get(name)?.length)) throw new Error('Faltan páginas para verificar la publicación.');
  const names = [...files.keys()].filter(name => name !== '.htaccess' && name !== 'contact.php');
  let count = 0;
  async function verify(name, mode) {
    const www = mode === 'www';
    const path = name.replace(/index\.html$/, '');
    const url = www ? 'https://www.avt.org.ar/' : origin + path + (mode === 'version' ? '?v=' + randomUUID() : '');
    const label = mode === 'version' ? 'Archivo ' + (count + 1) : www ? 'www' : path ? 'Contacto' : 'Portada';
    if (count) await wait(1000);
    count++;
    let status, body, redirect;
    try {
      const response = await request(url, { method: 'GET', redirect: 'manual', signal: AbortSignal.timeout(12000) });
      status = response.status;
      if (status === 200) body = Buffer.from(await response.arrayBuffer());
      else {
        redirect = www && [301, 302, 307, 308].includes(status) &&
          /^https:\/\/avt\.org\.ar\/?$/i.test(response.headers.get('location'));
        await response.body?.cancel();
      }
    } catch (error) {
      const code = error?.cause?.code ?? error?.code;
      const reason = error?.name === 'TimeoutError' ? 'ETIMEDOUT' : networkCodes.has(code) ? code : 'NETWORK_ERROR';
      throw new Error(label + ' (' + reason + ').');
    }
    if (redirect) return;
    if (status !== 200) throw new Error(label + ' (HTTP ' + status + ').');
    const expected = files.get(name);
    if (!body.equals(expected)) {
      const detail = label + ' (HTTP 200, ' + body.length + ' bytes de ' + expected.length + ' esperados).';
      // El mismo archivo ya coincidió al solicitarlo con un parámetro único.
      if (mode !== 'canonical') throw new Error(detail);
      report('Posible caché desactualizada sin parámetros en ' + detail);
    }
  }

  for (const name of names) {
    await verify(name, 'version');
    if (count % 10 === 0) report('Archivos verificados por HTTPS ' + count + '/' + names.length + '.');
  }
  for (const name of pages) await verify(name, 'canonical');
  await verify('index.html', 'www');
  report('Verificados ' + names.length + ' archivos por HTTPS y la portada de www.');
}

if (import.meta.main) {
  const { readPackage } = await import('./deploy-cpanel.mjs');
  await checkLive(readPackage(process.argv[2], 'production'));
}
