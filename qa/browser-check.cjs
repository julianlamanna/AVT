// Run against dist/ served by node qa/serve.cjs. Pass --demos for the development build.
const { chromium } = require('playwright');
const { default: AxeBuilder } = require('@axe-core/playwright');
const { writeFileSync } = require('node:fs');
const assert = require('node:assert/strict');
const manifest = require('../data/client-images.json');
const { highlights, team } = require('../data/original.mjs');
const baseURL = 'http://127.0.0.1:8081/';
const demos = process.argv.includes('--demos');
const routes = ['', 'notas/', 'notas/cada-viaje-empieza-antes-de-salir/', 'eventos/', 'eventos/dia-mundial-en-recuerdo-2026/', 'nosotros/', 'prevencion/', 'casos/', 'contacto/', 'privacidad/', 'terminos/'];
const sampleCase = 'casos/historia-fpo-01/';
if (demos) routes.push(sampleCase);
const widths = [320, 360, 390, 768, 1024, 1100, 1280, 1440, 1920];
const report = { layouts: 0, audits: 0, failures: [] };

async function audit(page, mode) {
  await page.evaluate(async () => {
    for (const image of document.images) image.loading = 'eager';
    await Promise.all(Array.from(document.images, img => img.decode()));
    await document.fonts.ready;
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  const result = await new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa','wcag21aa','best-practice']).analyze();
  for (const v of result.violations) {
    report.failures.push({ url: page.url(), mode, rule: v.id, nodes: v.nodes.map(n => [n.target,n.failureSummary]) });
  }
  report.audits++;
}
async function checkWidths(page) {
  for (const width of widths) {
    await page.setViewportSize({ width, height: 940 });
    const overflow = await page.evaluate(async () => {
      await document.fonts.ready;
      // Dejar que Chrome aplique los breakpoints al pasar de escritorio a móvil.
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return document.documentElement.scrollWidth - innerWidth;
    });
    if (overflow > 0) report.failures.push({ url: page.url(), width, overflow });
    report.layouts++;
  }
}
async function checkTeam(page, demo, navigate) {
  await navigate('nosotros/');
  const carousel = page.locator('.team-photo');
  if (demo === 'demo-2') return assert.equal(await carousel.count(),0);
  const members = page.locator('.team-member');
  assert.equal(await members.count(), 5);
  assert.equal(await members.locator('.team-portrait').count(), 5);
  assert.equal(await page.getByRole('dialog').count(), 0);
  for (const member of await members.all()) {
    const name = await member.locator('.team-name').innerText();
    const role = await member.locator('.team-role').innerText();
    const portrait = member.locator('.team-portrait');
    const src = await portrait.getAttribute('src');
    if (src) {
      const slug = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replaceAll(' ', '-');
      assert.equal(src, '/assets/images/nosotros/' + slug + '.webp');
      await portrait.evaluate(img => img.decode());
    } else {
      assert.equal(await portrait.innerText(), name.split(' ').map(word => word[0]).join(''));
    }
    await member.focus();
    await page.keyboard.press('Enter');
    const { profileName = name, bio } = team.find(person => person.name === name);
    const profile = page.getByRole('dialog', { name: profileName, exact: true });
    await profile.waitFor();
    assert.equal(await profile.locator('.team-role').innerText(), role);
    assert.equal(await profile.locator('.team-portrait').getAttribute('src'), src);
    assert.deepEqual(await profile.locator('.modal-body > p').allTextContents(), bio);
    await page.keyboard.press('Escape');
    assert.ok(await member.evaluate(el => el === document.activeElement));
  }
  await page.setViewportSize({width:320,height:568});
  await members.last().scrollIntoViewIfNeeded();
  await page.locator('.back-top i').waitFor({state:'hidden'});
  await members.filter({hasText:'Walter Gorbak'}).click();
  const dialog = page.getByRole('dialog');
  await audit(page, 'perfil móvil');
  const body = dialog.locator('.modal-body');
  assert.ok(await body.evaluate(el => el.scrollWidth <= el.clientWidth));
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  assert.ok(await body.evaluate(el => el === document.activeElement));
  await page.keyboard.press('End');
  await page.waitForFunction(() => document.querySelector('.team-profile.show .modal-body').scrollTop > 0);
  await dialog.getByRole('button', {name:'Cerrar perfil'}).click();
  assert.equal(await dialog.count(), 0);
  await page.setViewportSize({width:1440,height:900});
  assert.equal(await carousel.locator('img').count(),2);
  const button = name => carousel.getByRole('button', {name});
  const photo = () => carousel.locator('img:not([aria-hidden="true"])').getAttribute('src');
  assert.ok(await button('Reproducir presentación').isVisible());

  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.clock.install();
  await page.reload();
  await button('Pausar presentación').click();
  const first = await photo();
  assert.match(first, /casa-rosada/);
  await page.clock.fastForward(7000);
  assert.equal(await photo(),first);
  await button('Foto siguiente').click();
  const second = await photo();
  assert.notEqual(second,first);
  await page.keyboard.press('ArrowLeft');
  assert.equal(await photo(),first);
  await page.keyboard.press('ArrowRight');
  assert.equal(await photo(),second);
  await button('Foto anterior').click();
  assert.equal(await photo(),first);
  await button('Reproducir presentación').click();
  await page.mouse.move(0,0);
  await members.first().click();
  await page.clock.fastForward(7000);
  assert.equal(await photo(),first);
  await page.mouse.click(10,10);
  await page.clock.fastForward(7000);
  assert.equal(await photo(),second);
}
async function checkEventLayout(page) {
  const header = await page.locator('.page-hero .container').boundingBox();
  const facts = await page.locator('.event-facts').boundingBox();
  assert.equal(facts.x, header.x);
  assert.equal(facts.width, header.width);
  const crumbs = await page.locator('.breadcrumb-nav a, .breadcrumb-nav [aria-current]').evaluateAll(items =>
    items.map(item => {
      const { y, height } = item.getBoundingClientRect();
      return { center: y + height / 2, decoration: getComputedStyle(item).textDecorationLine };
    }));
  assert.equal(crumbs.length, 3);
  for (const crumb of crumbs) {
    assert.ok(Math.abs(crumb.center - crumbs[0].center) < 1, 'Alineación de la ruta de navegación');
    assert.equal(crumb.decoration, 'none');
  }
}
async function checkBackTop(page) {
  const button = page.locator('.back-top');
  assert.equal(await button.count(), 1);
  assert.equal(await page.evaluate(() => window.scrollY), 0);
  await button.waitFor({ state: 'hidden' });
  await page.evaluate(() => window.scrollTo({ top: 1, behavior: 'instant' }));
  await button.waitFor({ state: 'visible' });
  assert.equal(await page.evaluate(() => window.scrollY), 1);
  assert.ok(await button.evaluate(el => {
    const rect = el.getBoundingClientRect();
    return rect.top >= 0 && rect.left >= 0 && rect.bottom <= innerHeight && rect.right <= innerWidth;
  }), 'Volver arriba debe aparecer dentro de la pantalla al desplazar 1 px');
  await page.evaluate(() => window.scrollTo({ top: innerHeight, behavior: 'instant' }));
  await button.click();
  await page.waitForFunction(() => window.scrollY === 0);
  await button.waitFor({ state: 'hidden' });
}
async function checkNavigation(page, prefix, mobile) {
  if (mobile) {
    await page.locator('.menu-toggle').click();
    await page.locator('#mobile-menu.show').waitFor();
  }
  const nav = page.locator(mobile ? '.mobile-nav' : '.desktop-nav');
  await nav.waitFor();
  assert.equal(await nav.locator('a[href$="/contacto/"]').count(), 0);
  assert.equal(await nav.getByRole('link', { name: 'Contacto', exact: true }).count(), 0);
  const cta = page.locator(mobile ? '#mobile-menu' : '.header-actions').getByRole('link', { name: 'Contactanos', exact: true });
  await cta.waitFor();
  assert.equal(await cta.getAttribute('href'), '/' + prefix + 'contacto/');
  if (mobile) {
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => document.activeElement.classList.contains('menu-toggle'));
  }
}
async function checkEdition(browser, demo) {
  const context = await browser.newContext({ viewport: {width:1440, height:900}, colorScheme:'dark' });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', error => report.failures.push({error: error.message}));
  page.on('response', res => { if (res.status() >= 400) report.failures.push({url:res.url(), status:res.status()}); });
  const prefix = demos ? demo + '/' : '';
  const navigate = async route => {
    const url = baseURL + prefix + route;
    const response = await page.goto(url);
    assert.equal(response.status(), 200, url);
    assert.equal(page.url(), url);
    if (!demos) {
      assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'), 'https://avt.org.ar/' + route);
      assert.equal(await page.locator('.demo-nav, .dev-label, a[href*="/demo-1/"], a[href*="/demo-2/"]').count(), 0, url);
      assert.doesNotMatch(await page.locator('body').innerText(), /\bdemos?\b|\bfpo\b|volver al selector|versión (?:en|de) desarrollo|de muestra|maqueta|a confirmar/i, url);
    }
  };
  const theme = async choice => {
    await page.locator('.theme-control summary').click();
    await page.locator('[data-theme-choice="' + choice + '"]').click();
  };
  const currentTheme = () => page.locator('html').getAttribute('data-theme');
  await navigate('');
  assert.equal(await currentTheme(),'light');
  await checkNavigation(page, prefix, false);
  if (demo === 'demo-1') await checkBackTop(page);
  await theme('dark');
  await page.reload();
  assert.equal(await currentTheme(),'dark');
  if (demo === 'demo-1') await checkBackTop(page);
  await theme('system');
  await page.emulateMedia({colorScheme:'light'});
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'light');
  await theme('light');
  const images = await page.locator('.documentary-photo img').evaluateAll(elements => elements.map(img => img.src.split('/').at(-1)));
  const otherPhoto = demo === 'demo-1' ? manifest['58.jpg'] : manifest['JUL_1292.JPG'];
  for (const { file } of Object.values(manifest)) assert.equal(images.includes(file), file !== otherPhoto.file, file);
  if (demo === 'demo-2') {
    const current = page.locator('.gallery figure:visible figcaption');
    await page.getByRole('button', {name:'Foto siguiente'}).click();
    assert.match(await current.textContent(), /02 \/ 03/);
    await page.keyboard.press('ArrowLeft');
    assert.match(await current.textContent(), /01 \/ 03/);
    await page.getByRole('button', {name:'Foto anterior'}).click();
    assert.match(await current.textContent(), /03 \/ 03/);
  } else {
    const action = page.locator('.hero .actions a');
    assert.equal(await action.count(), 1);
    assert.equal((await action.textContent()).trim(), 'Conocé AVT');
    assert.equal(await action.getAttribute('href'), '/' + prefix + 'nosotros/');
    const footer = page.locator('.site-footer');
    assert.doesNotMatch(await footer.textContent(), /Email institucional/i);
    assert.equal(await footer.locator('a[href="mailto:hola@avt.org.ar"]').innerText(), 'hola@avt.org.ar');
    assert.equal(await footer.locator('.instagram-link').getAttribute('href'), 'https://www.instagram.com/asocvictimastransito/');
  }
  await page.setViewportSize({width:390,height:844});
  await checkNavigation(page, prefix, true);
  if (demo === 'demo-1') {
    await checkBackTop(page);
    await theme('dark');
    assert.equal(await currentTheme(),'dark');
    await checkBackTop(page);
    await theme('light');
  }
  await page.setViewportSize({width:1440,height:900});
  await navigate('notas/');
  const visible = () => page.locator('[data-note]:visible').count();
  assert.equal(await visible(),6);
  await page.locator('[data-load-more]').click();
  assert.equal(await visible(),9);
  await page.locator('[data-category-choice="Educación"]').click();
  assert.equal(await visible(),2);
  await page.locator('#note-search').fill('EDUCACION');
  await page.waitForFunction(() => document.querySelectorAll('[data-note]:not([hidden])').length === 1);
  const sort = page.locator('#note-sort');
  const orders = demos ? ['newest','oldest','az','za'] : ['az','za'];
  assert.deepEqual(await sort.locator('option').evaluateAll(options => options.map(option => option.value)), orders);
  await sort.selectOption('za');
  await page.locator('#note-search').fill('zzzzzzzzzz');
  await page.locator('[data-empty]').waitFor();
  await page.locator('[data-reset-filters]').click();
  assert.equal(await visible(),6);
  assert.equal(await sort.inputValue(), orders[0]);
  assert.equal(page.url(), baseURL + prefix + 'notas/');
  for (const order of orders) {
    await sort.selectOption(order);
    assert.equal(new URL(page.url()).searchParams.get('orden'), order === orders[0] ? null : order);
    const values = await page.locator('[data-note]:visible').evaluateAll((cards, sort) => cards.map(c => c.dataset[sort === 'az' || sort === 'za' ? 'title' : 'date']), order);
    const expected = [...values].sort((a,b) => a.localeCompare(b,'es',{sensitivity:'base'}));
    if (order === 'za' || order === 'newest') expected.reverse();
    assert.deepEqual(values, expected);
  }
  await navigate('eventos/');
  const total = await page.locator('[data-event]').count();
  if (!demos) {
    const links = await page.locator('[data-event] a').evaluateAll(items => items.map(link => link.pathname));
    assert.deepEqual(links, highlights.map(event => '/eventos/' + event.slug + '/'));
  }
  const upcoming = await page.locator('[data-event]:visible').count();
  await page.locator('[data-event-period="past"]').click();
  assert.equal(await page.locator('[data-event]:visible').count(), total - upcoming);
  await page.locator('[data-event-period="upcoming"]').click();
  assert.equal(await page.locator('[data-event]:visible').count(), upcoming);
  if (demos) {
    const other = demo === 'demo-1' ? 'demo-2' : 'demo-1';
    await page.locator('.demo-nav a').last().click();
    await page.waitForURL(baseURL + other + '/eventos/');
    await page.locator('.demo-nav a').first().click();
    await page.waitForURL(baseURL);
  } else {
    await page.locator('.site-header .brand').click();
    await page.waitForURL(baseURL);
    for (const path of ['demo-1/', 'demo-2/', sampleCase, 'eventos/charlas-de-educacion-vial/']) {
      const res = await context.request.get(baseURL + path, { maxRedirects: 0 });
      assert.equal(res.status(), 404, path);
    }
  }
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await navigate('');
  assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior),'auto');
  const floresta = 'eventos/misa-triple-crimen-de-floresta/';
  const editionRoutes = demo === 'demo-1' ? [...routes, floresta] : routes;
  for (const route of editionRoutes) {
    await navigate(route);
    await checkWidths(page);
    await page.setViewportSize({width:1440, height:900});
    await audit(page, 'light');
    if (route === floresta) await checkEventLayout(page);
    await theme('dark');
    await audit(page, 'dark');
    await theme('light');
  }
  await checkTeam(page, demo, navigate);
  await context.close();
}
(async () => {
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' });
  try {
    if (demos) {
      const context = await browser.newContext();
      const page = await context.newPage();
      await page.goto(baseURL);
      await checkWidths(page);
      await audit(page, 'light');
      await context.close();
    }
    const editions = demos ? ['demo-1', 'demo-2'] : ['demo-1'];
    await Promise.all(editions.map(demo => checkEdition(browser, demo)));
    writeFileSync(__dirname + '/browser-report.json',JSON.stringify(report,null,2));
    console.log({ layouts: report.layouts, audits: report.audits, failures: report.failures.map(({nodes, ...fields}) => ({...fields, first: nodes?.[0]})) });
    if (report.failures.length) process.exitCode = 1;
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode=1; });
