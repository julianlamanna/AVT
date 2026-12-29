// End-to-end PHP verification. All SMTP traffic is captured on loopback; no external mail is sent.
const { spawn } = require('node:child_process');
const { createServer } = require('node:net');
const http = require('node:http');
const { mkdtempSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const workspace = path.resolve(__dirname, '../dist');
const demos = process.argv.includes('--demos');
const checks = [];
checks.push = function(...items) { items.forEach(item=>console.log('PASS: ' + item)); return Array.prototype.push.apply(this,items); };
const processes = [];
const captures = [];
const smtpPort = 25260;
let rejectMail = false;
let browser;
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
function request(url, method='GET', body='', headers={}) {
  return new Promise((resolve,reject) => {
    const req = http.request(url,{method,agent:false,headers:{...(method === 'POST' ? {'Content-Type':'application/x-www-form-urlencoded','Content-Length':Buffer.byteLength(body)} : {}),...headers}},res=>{
      let text=''; res.setEncoding('utf8'); res.on('data',chunk=>text+=chunk); res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,text}));
    });
    req.on('error',reject); req.end(body);
  });
}
const smtp = createServer(socket => {
  socket.setEncoding('utf8');
  socket.write('220 localhost AVT QA\r\n');
  let buffer = '', data = false, message = [];
  socket.on('data', chunk => {
    buffer += chunk;
    let end;
    while ((end = buffer.indexOf('\r\n')) !== -1) {
      const line = buffer.slice(0,end); buffer = buffer.slice(end+2);
      if (data) {
        if (line === '.') { captures.push(message.join('\r\n')); data = false; message = []; socket.write('250 Accepted locally\r\n'); }
        else message.push(line.replace(/^\.\./,'.'));
      } else if (/^(EHLO|HELO)/i.test(line)) socket.write('250 localhost\r\n');
      else if (/^(MAIL FROM|RCPT TO)/i.test(line)) socket.write(rejectMail ? '550 Rejected for QA\r\n' : '250 OK\r\n');
      else if (/^DATA/i.test(line)) { data = true; socket.write('354 Send data\r\n'); }
      else if (/^QUIT/i.test(line)) { socket.end('221 Bye\r\n'); }
      else socket.write('250 OK\r\n');
    }
  });
});
async function server(port, configured) {
  const store = mkdtempSync(path.join(tmpdir(),'avt-contact-qa-'));
  const proc = spawn('php', ['-d','SMTP=127.0.0.1','-d',`smtp_port=${smtpPort}`,'-d','sendmail_from=avt@example.test','-d',`session.save_path=${store}`,'-S',`127.0.0.1:${port}`,'-t',workspace], {
    windowsHide:true,
    env:{...process.env, CONTACT_RATE_DIR:store, CONTACT_EMAIL:configured ? 'recipient@example.test' : '', FROM_EMAIL:configured ? 'avt@example.test' : '', FROM_NAME:'AVT QA'},
    stdio:['ignore','ignore','pipe'],
  });
  processes.push(proc);
  let logs = '';
  proc.stderr.on('data', chunk => { logs += chunk.toString(); });
  proc.on('error',error => { logs += error.message; });
  for (let tries=0;tries<50;tries++) {
    try { await request(`http://127.0.0.1:${port}/`); return `http://127.0.0.1:${port}/contact.php`; } catch { await delay(100); }
  }
  throw new Error('PHP QA server failed: ' + logs);
}
function client(endpoint) {
  let cookie = '';
  return async (fields, method='POST', headers={}) => {
    const res = await request(endpoint,method,method === 'POST' ? new URLSearchParams(fields).toString() : '',{...(cookie ? {cookie} : {}),...headers});
    if (res.headers['set-cookie']) cookie = res.headers['set-cookie'][0].split(';')[0];
    return {status:res.status, body:JSON.parse(res.text)};
  };
}
const valid = token => ({action:'send',token,name:'Persona de prueba',email:'reply@example.test',phone:'+54 11 5555 5555',reason:'Consulta general',message:'Este mensaje es una prueba local del formulario.',privacy:'accepted',website:''});
(async () => {
  await new Promise(resolve => smtp.listen(smtpPort,'127.0.0.1',resolve));
  const unconfiguredURL = await server(8082,false);
  const send = client(unconfiguredURL);
  assert.equal((await send({},'GET')).status,405); checks.push('POST only');
  assert.equal((await send({action:'prepare'},'POST',{'Sec-Fetch-Site':'cross-site'})).status,403); checks.push('Cross-site rejected');
  assert.equal((await send(valid('a'.repeat(64)))).status,403); checks.push('Missing or invalid token rejected');
  const prep = await send({action:'prepare'});
  assert.equal(prep.status,200); const token = prep.body.token;
  assert.equal((await send(valid(token))).status,429); checks.push('Minimum server-side submission time');
  await delay(3100);
  assert.equal((await send({...valid(token),website:'bot.test'})).status,422); checks.push('Honeypot rejected');
  const invalid = await send({...valid(token),name:'X',email:'person@example.test\r\nBcc: injected@example.test',phone:'abc',reason:'Unknown',message:'Short',privacy:''});
  assert.equal(invalid.status,422);
  for (const field of ['name','email','phone','reason','message','privacy']) assert.equal(invalid.body.fields[field],true);
  checks.push('All required fields, email/header injection, phone and reason validation');
  assert.equal((await send({...valid(token),message:'a'.repeat(5001)})).status,422); checks.push('Textarea maximum enforced server-side');
  const arrayInput = valid(token); delete arrayInput.name; arrayInput['name[]'] = 'Unexpected array';
  assert.equal((await send(arrayInput)).status,422); checks.push('Malformed array inputs rejected');
  assert.equal((await send({...valid(token),message:'a'.repeat(41000)})).status,413); checks.push('Oversized request rejected');
  const unavailable = await send(valid(token));
  assert.equal(unavailable.status,503); assert.match(unavailable.body.message,/no está habilitado/); checks.push('Missing mail configuration gives honest unavailable state');
  await send(valid(token));
  assert.equal((await send(valid(token))).status,429);
  const otherSession = client(unconfiguredURL);
  const otherToken = (await otherSession({action:'prepare'})).body.token;
  await delay(3100);
  assert.equal((await otherSession(valid(otherToken))).status,429); checks.push('Atomic IP rate limit persists across sessions');

  const configuredURL = await server(8083,true);
  const configuredSend = client(configuredURL);
  const goodToken = (await configuredSend({action:'prepare'})).body.token;
  await delay(3100);
  const success = await configuredSend({...valid(goodToken),name:'<b>Persona de prueba</b>',message:'<b>Mensaje de prueba local</b> con contenido válido.'});
  assert.equal(success.status,200); assert.equal(success.body.ok,true);
  assert.equal(captures.length,1);
  const captured = captures[0];
  assert.match(captured,/Reply-To: reply@example\.test/i);
  const content = Buffer.from(captured.split('\r\n\r\n').slice(1).join('\r\n\r\n'),'base64').toString('utf8');
  assert.match(content,/Nombre: Persona de prueba/);
  assert.match(content,/Mensaje de prueba local/);
  assert.doesNotMatch(content,/<b>/);
  assert.equal((await configuredSend(valid(goodToken))).status,403); checks.push('mail() hands UTF-8 plain text to local SMTP, strips HTML, correct Reply-To, token consumed');
  rejectMail = true;
  const rejectToken = (await configuredSend({action:'prepare'})).body.token;
  await delay(3100);
  assert.equal((await configuredSend(valid(rejectToken))).status,503); checks.push('SMTP failure returns JSON error, never success');
  rejectMail = false;

  browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' });
  const page = await browser.newPage({viewport:{width:390,height:844}});
  await page.goto(`http://127.0.0.1:8083/${demos ? 'demo-2/' : ''}contacto/?motivo=Eventos&evento=Prueba%20local`);
  assert.equal(await page.locator('[data-contact-form]').getAttribute('action'), '/contact.php');
  assert.equal(await page.locator('#contact-reason').inputValue(),'Eventos');
  await page.locator('#contact-name').fill('Prueba del navegador');
  await page.locator('#contact-email').fill('browser@example.test');
  await page.locator('#contact-message').fill('Esta es una prueba de envío con captura SMTP local.');
  await page.locator('#contact-privacy').check();
  await page.locator('button[type="submit"]').click();
  await page.locator('.form-status[data-state="success"]').waitFor();
  assert.match(await page.locator('.form-status').textContent(),/Mensaje enviado/);
  assert.equal(await page.locator('#contact-name').inputValue(),'');
  assert.equal(await page.locator('button[type="submit"]').isDisabled(),false);
  assert.equal(captures.length,2); checks.push('Browser AJAX success, prefilled event reason, accessible feedback, reset and button restored');
  await page.goto(`http://127.0.0.1:8082/${demos ? 'demo-1/' : ''}contacto/`);
  await page.locator('#contact-name').fill('Prueba del navegador');
  await page.locator('#contact-email').fill('browser@example.test');
  await page.locator('#contact-reason').selectOption('Consulta general');
  await page.locator('#contact-message').fill('Probamos el mensaje de error sin perder el texto.');
  await page.locator('#contact-privacy').check();
  await page.locator('button[type="submit"]').click();
  await page.locator('.form-status[data-state="error"]').waitFor();
  assert.equal(await page.locator('#contact-name').inputValue(),'Prueba del navegador');
  assert.equal(await page.locator('button[type="submit"]').isDisabled(),false); checks.push('Browser error feedback preserves form data and enables retry');
  console.log(JSON.stringify({passed:checks.length,checks,localSMTPMessages:captures.length,externalMessages:0},null,2));
  writeFileSync(path.join(__dirname,'contact-report.json'),JSON.stringify({passed:checks.length,checks,localSMTPMessages:captures.length,externalMessages:0},null,2));
})().catch(error => {console.error(error); process.exitCode=1;}).finally(async () => {
  if (browser) await browser.close();
  processes.forEach(proc=>proc.kill());
  smtp.close();
});
