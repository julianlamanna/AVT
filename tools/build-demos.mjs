import { cpSync } from 'node:fs';
import { build } from 'astro';

// Solo esta compilación agrega el selector, las dos propuestas y el bloqueo de indexación.
await build({ srcDir: './demos', site: 'https://dev.avt.org.ar' });
cpSync('demos/public', 'dist', { recursive: true });
