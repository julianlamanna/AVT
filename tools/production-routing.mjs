import { createHash } from 'node:crypto';

export const fingerprint = value => createHash('sha256').update(value).digest('hex');
export const aliasSignature = names => fingerprint(JSON.stringify([...new Set(names)].sort()));

// Identidades leídas en el diagnóstico de producción. Nunca registrar los dominios de terceros.
export const sharedRoot = {
  aliases: 'b48c2fba2e2770194745b23850ee4503675ddb7e10beb73bb35e51dbb73339c9',
  index: 'eb0a637512a1ca701350a230f738a86b447d42172834700337b8613bde360d00',
};

const start = '# BEGIN AVT scoped site';
const end = '# END AVT scoped site';
const hostRule = String.raw`RewriteCond %{HTTP_HOST} ^(?:www\.)?avt\.org\.ar(?::(?:80|443))?$ [NC]`;
const blockDirect = String.raw`RewriteRule ^avt-site-[a-f0-9-]{36}(?:/|$) - [F,NC,L]`;

export function scopedConfig(previous, folder, files) {
  if (!/^avt-site-[a-f0-9-]{36}$/.test(folder)) throw new Error('Destino aislado inválido.');
  const parts = previous.split(start);
  if (parts.length > 2 || previous.split(end).length !== parts.length || (parts.length === 2 && !parts[1].trimEnd().endsWith(end))) {
    throw new Error('Hay cambios externos en las reglas de AVT. No se modificó el servidor.');
  }
  const original = parts[0];
  // Las reglas del hosting se respetan. Solo se enrutan los dos nombres aprobados y las rutas del paquete.
  const lines = [start, 'RewriteEngine On', blockDirect];
  const resources = [];
  for (const path of files.keys()) {
    if (path === '.htaccess') continue;
    if (/^(?:[\w-]+\/)*index\.html$/.test(path)) {
      const dir = path.slice(0, -'index.html'.length);
      if (dir) lines.push(hostRule, 'RewriteRule ^' + dir.slice(0, -1) + '$ /' + dir + ' [R=302,L]');
      lines.push(hostRule, 'RewriteRule ^' + dir + '(?:index\\.html)?$ ' + folder + '/' + path + ' [END]');
    } else if (/^[\w./-]+$/.test(path) && !path.includes('..')) resources.push(path.replaceAll('.', '\\.'));
    else throw new Error('Recurso inválido en la configuración aislada.');
  }
  // Los grupos pequeños mantienen la longitud de cada directiva dentro del límite de Apache.
  for (let i = 0; i < resources.length; i += 12) {
    lines.push(hostRule, 'RewriteRule ^(' + resources.slice(i, i + 12).join('|') + ')$ ' + folder + '/$1 [END]');
  }
  return original + (original.endsWith('\n') ? '' : '\n') + lines.join('\n') + '\n' + end + '\n';
}
