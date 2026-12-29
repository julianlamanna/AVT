// Solo para el paso opcional posterior al despliegue. El destinatario lo determina contact.php.
import { setTimeout as wait } from 'node:timers/promises';

const endpoint = 'https://avt.org.ar/contact.php';

export async function testContact(env, request = fetch) {
  if (env.GITHUB_EVENT_NAME !== 'workflow_dispatch' || env.GITHUB_REPOSITORY !== 'julianlamanna/AVT' ||
      env.GITHUB_REF !== 'refs/heads/main' || env.AVT_CONFIRM !== 'avt.org.ar' ||
      !/^\d+$/.test(env.GITHUB_RUN_ID) || !/^[1-9]\d*$/.test(env.GITHUB_RUN_ATTEMPT)) {
    throw new Error('La prueba del formulario requiere una publicación manual confirmada desde main.');
  }
  const reference = 'AVT-' + env.GITHUB_RUN_ID;
  if (env.GITHUB_RUN_ATTEMPT !== '1') {
    console.log('Prueba omitida para evitar un envío duplicado en un reintento de ' + reference + '.');
    return;
  }

  async function post(fields, cookie) {
    const headers = { Accept: 'application/json', Origin: 'https://avt.org.ar' };
    if (cookie) headers.Cookie = cookie;
    let response, data;
    try {
      response = await request(endpoint, {
        method: 'POST', body: new URLSearchParams(fields), headers,
        redirect: 'error', signal: AbortSignal.timeout(20000),
      });
      if (response.ok) data = await response.json();
    } catch {
      throw new Error('No se pudo confirmar la respuesta del formulario en ' + fields.action + '. No se reintentó.');
    }
    if (!response.ok || data?.ok !== true) {
      throw new Error(`El formulario rechazó ${fields.action} (HTTP ${response.status}). Revisá el servicio de correo y la sesión PHP.`);
    }
    return { response, data };
  }

  const { response, data } = await post({ action: 'prepare' });
  const cookie = response.headers.getSetCookie().map(value => value.split(';', 1)[0])
    .find(value => /^avt_contact=[a-zA-Z0-9,-]+$/.test(value));
  if (!cookie || !/^[a-f0-9]{64}$/.test(data.token) ||
      !Number.isInteger(data.minimumWait) || data.minimumWait < 3 || data.minimumWait > 30) {
    throw new Error('La sesión del formulario es inválida. Se canceló el envío.');
  }
  await wait(data.minimumWait * 1000 + 250);
  // Una respuesta tardía no descarta que PHP ya haya entregado el mensaje al servidor de correo.
  await post({
    action: 'send', token: data.token, name: 'Prueba de contacto AVT', email: 'hola@avt.org.ar',
    reason: 'Consulta general', phone: '', privacy: 'accepted', website: '',
    message: `Prueba del formulario de contacto de avt.org.ar. Referencia ${reference}. No hace falta responder.`,
  }, cookie);
  console.log(`El formulario aceptó la prueba ${reference}. Confirmá la recepción en la casilla de destino.`);
}

if (import.meta.main) await testContact(process.env);
