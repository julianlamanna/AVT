import { chromium } from 'playwright';
import sharp from 'sharp';

const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 816 } });
  for (const demo of ['demo-1', 'demo-2']) {
    await page.goto('http://127.0.0.1:8081/' + demo + '/');
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(Array.from(document.images).filter(el => el.loading !== 'lazy').map(el => el.decode()));
    });
    const screenshot = await page.screenshot();
    await sharp(screenshot).webp({ quality: 91 }).toFile('demos/public/assets/images/' + demo + '.webp');
  }
} finally {
  await browser.close();
}
