import { defineConfig } from 'astro/config';
import { site } from './data/content.mjs';

export default defineConfig({
  site: site.canonicalBase,
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory' },
});
