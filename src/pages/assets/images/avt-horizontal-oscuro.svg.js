import { readFileSync } from 'node:fs';

// Mantener el corazón amarillo y la bandera del original sobre fondo oscuro.
export function GET() {
  const logo = readFileSync('public/assets/images/avt-horizontal.svg', 'utf8');
  return new Response(logo.replace('fill="#313538"', 'fill="#fff"'), {
    headers: { 'Content-Type': 'image/svg+xml' },
  });
}
