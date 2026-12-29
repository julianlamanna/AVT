// Authoring only. Usage: node tools/prepare-client-images.mjs <source directory>
// Dependencies live outside the site and are never required on the hosting server.
import sharp from 'sharp';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
const source = process.argv[2];
if (!source) throw new Error('Provide the directory containing the client photographs.');
const images = [
  ['46.png', 'avt-prevencion-alcohol-cero-seguridad-vial', 'Actividad de prevención y concientización sobre Alcohol Cero y seguridad vial'],
  ['31.jpg', 'avt-prevencion-ciclistas-seguridad-vial', 'Campaña de concientización para ciclistas sobre seguridad vial'],
  ['19-9 1.jfif', 'avt-educacion-control-seguridad-vial', 'Actividad educativa y preventiva durante un control de seguridad vial'],
  ['76.jpg', 'avt-educacion-vial-infancias-bicicletas', 'Actividad de educación vial con niños y bicicletas'],
  ['9-6 3.jfif', 'avt-educacion-vial-estudiantes-escuela', 'Actividad de educación y concientización vial con estudiantes'],
  ['4-3 1.jfif', 'avt-educacion-vial-universidad-estudiantes', 'Jornada de educación vial con estudiantes universitarios'],
  ['17-5 10.jfif', 'avt-comunidad-campana-prevencion-vial', 'Participación comunitaria en campaña de prevención vial'],
  ['campañas internacionales.jfif', 'avt-campanas-concientizacion-victimas-transito', 'Participación en campañas de concientización por víctimas de tránsito'],
  ['79.jpg', 'avt-comunidad-mural-prevencion-seguridad-vial', 'Jóvenes participando en un mural de prevención y seguridad vial'],
  ['80.jpg', 'avt-campana-alcohol-conduccion-prevencion', 'Campaña de prevención sobre alcohol y conducción'],
  ['84.jpg', 'avt-arte-educacion-seguridad-vial', 'Obra educativa de concientización sobre seguridad vial'],
  ['58.jpg', 'viviam-perrone-seguridad-vial-avt', 'Viviam Perrone durante una actividad pública de concientización'],
  ['JUL_1292.JPG', 'viviam-perrone-legislatura-portena-presentacion-avt', 'Viviam Perrone sostiene un micrófono y lleva un retrato de Kevin Sedano en la Legislatura porteña.',
    { left: 752, top: 648, width: 3280, height: 4100 }],
];
const manifest = {};
let originalBytes = 0, webBytes = 0;
for (const [original, name, alt, crop] of images) {
  const input = await readFile(join(resolve(source), original));
  originalBytes += input.length;
  const photo = sharp(input).rotate();
  if (crop) photo.extract(crop);
  const directory = new URL(original === '58.jpg' ? '../demos/public/assets/images/' : '../public/assets/images/', import.meta.url);
  const target = new URL(`${name}.webp`, directory);
  const result = await photo.clone().resize({ width: 1440, withoutEnlargement: true }).webp({ quality: 84, effort: 6 }).toFile(target.pathname.replace(/^\/(\w:)/, '$1'));
  const entry = { file: `${name}.webp`, alt, width: result.width, height: result.height, bytes: result.size };
  webBytes += result.size;
  if (result.width > 640) {
    const small = new URL(`${name}-small.webp`, directory);
    const resized = await photo.clone().resize({ width: 640 }).webp({ quality: 82, effort: 6 }).toFile(small.pathname.replace(/^\/(\w:)/, '$1'));
    entry.small = { file: `${name}-small.webp`, width: resized.width, height: resized.height, bytes: resized.size };
  }
  manifest[original] = entry;
}
await writeFile(new URL('../data/client-images.json', import.meta.url), JSON.stringify(manifest, null, 2) + '\n');
console.log(JSON.stringify({ images: images.length, originalBytes, webBytes, savedPercent: Math.round(100 * (1 - webBytes / originalBytes)) }));
