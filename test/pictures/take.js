// Saves pictures of every screen in build/screens, to compare them with the design.
// It needs Playwright with Chromium: npx playwright install chromium
const { execFileSync } = require('node:child_process');
const { mkdirSync, readFileSync } = require('node:fs');
const { createServer } = require('node:http');
const { join } = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { chromium } = require('playwright');

const root = join(__dirname, '../..');
const out = join(root, 'build/screens');
const bundle = join(root, 'build/pictures.js');
const FONTS = ['Figtree-Regular', 'Figtree-SemiBold', 'Figtree-Bold', 'Unbounded-SemiBold'];
const HTML = `<!doctype html><meta name="viewport" content="width=device-width"><style>
${FONTS.map((it) => `@font-face { font-family: "${it}"; src: url("/${it}.ttf") }`).join('\n')}
html, body, #app { height: 100%; margin: 0; overflow: hidden } #app { display: flex }
</style><div id="app"></div><script src="/page.js"></script>`;

let db;
const server = createServer((request, response) => {
  if (request.url === '/database') {
    let body = '';
    request.on('data', (part) => (body += part));
    request.on('end', () => {
      const { call, sql, args } = JSON.parse(body);
      const result = call === 'exec' ? db.exec(sql) : db.prepare(sql)[call](...args);
      response.end(JSON.stringify(result ?? null));
    });
  } else if (request.url === '/page.js') response.end(readFileSync(bundle));
  else if (request.url.endsWith('.ttf')) response.end(readFileSync(join(root, 'assets/fonts', request.url)));
  else response.setHeader('content-type', 'text/html; charset=utf-8').end(HTML);
});

const WIDGETS = [
  ['widget-wide', 348, 192, 1],
  ['widget-tall', 172, 348, 1],
  ['widget-wide-small', 290, 144, 0],
  ['widget-wide-done', 348, 240, 3],
  ['widget-tall-done', 200, 400, 3],
];
/** Android shows these two in its list of widgets. */
const PREVIEWS = ['widget-wide', 'widget-tall'];

const PHONE = { width: 390, height: 844 };

/** Does what the largest text setting of Android does. It runs in the page. */
function largeText() {
  for (const it of document.querySelectorAll('#app [dir], #app input')) {
    if (it.dataset.large) continue;
    const { fontSize, lineHeight } = getComputedStyle(it);
    it.dataset.large = 'yes';
    it.style.fontSize = `${parseFloat(fontSize) * 1.5}px`;
    if (lineHeight !== 'normal') it.style.lineHeight = `${parseFloat(lineHeight) * 1.5}px`;
  }
}

async function main() {
  mkdirSync(out, { recursive: true });
  const entry = 'test/pictures/page.tsx';
  const args = ['expo', 'export:embed', '--platform', 'web', '--dev', 'false', '--entry-file', entry, '--bundle-output', bundle];
  execFileSync('npx', args, { cwd: root, stdio: ['ignore', 'ignore', 'inherit'], env: { ...process.env, EXPO_NO_TELEMETRY: '1' } });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const browser = await chromium.launch();
  const problems = [];

  /** Each way starts with a new database, and its pages can run at the same time only with their own server. */
  async function way(name, { empty = false, ...options }, steps) {
    if (!name.startsWith(process.env.ONLY ?? '')) return;
    db = new DatabaseSync(':memory:');
    const context = await browser.newContext({ viewport: PHONE, deviceScaleFactor: 2, reducedMotion: 'reduce', ...options });
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    page.on('pageerror', (e) => problems.push(`${name}: ${e.message}`));
    page.on('console', (it) => it.type() === 'error' && problems.push(`${name}: ${it.text()}`));
    await page.goto(`http://127.0.0.1:${server.address().port}/${empty ? '#empty' : ''}`);
    await page.evaluate(() => document.fonts.ready);
    const see = {
      page,
      tap: async (text) => {
        await page.getByText(text, { exact: true }).last().click();
        await page.waitForTimeout(80);
      },
      icon: async (label) => {
        await page.getByLabel(label, { exact: true }).last().click();
        await page.waitForTimeout(80);
      },
      type: (field, text) => page.getByLabel(field, { exact: true }).last().fill(text),
      picture: async (it) => {
        await page.waitForTimeout(120);
        await page.screenshot({ path: join(out, `${name}${it}.png`) });
      },
    };
    try {
      await steps(see);
    } catch (e) {
      problems.push(`${name}: ${e.message}`);
      await page.screenshot({ path: join(out, `${name}failed.png`) });
    }
    await context.close();
  }

  await way('empty-', { empty: true }, async ({ icon, picture }) => {
    await picture('today');
    for (const tab of ['Milestones', 'Evaluate', 'Gym']) {
      await icon(tab);
      await picture(tab.toLowerCase());
    }
  });

  for (const colorScheme of ['light', 'dark']) {
    await way(`${colorScheme}-`, { colorScheme }, async ({ tap, icon, type, picture, page }) => {
      await picture('today');
      await tap('Not in the mood');
      await picture('mood-low');
      await tap('Super');
      await picture('mood-super');
      await tap('Normal');
      await tap('Pick for tomorrow');
      await icon('Practice test 3');
      await icon('Gym');
      await picture('pick');
      await tap('Ready');
      await tap('Practice test 1');
      await picture('task');
      await tap('Finish and add my result');
      await type('Your score', '8.5');
      await picture('result');
      await tap('Save result');
      await picture('done');
      await tap('Keep going');
      await picture('today-done');
      await icon('Menu');
      await picture('menu');
      await tap('Settings');
      await icon('Plan your day');
      await icon('Plan tomorrow');
      await picture('reminders');
      await icon('Back');
      await icon('Menu');
      await tap('Backup and storage');
      await picture('backup');
      await icon('Back');
      await page.getByLabel(/^Level /).last().click();
      await page.waitForTimeout(80);
      await picture('level');
      await icon('Close');
      await icon('Milestones');
      await picture('milestones');
      await tap('1 year');
      await page.waitForTimeout(300);
      await picture('milestones-year');
      await icon('Speak and travel, from 1 Apr 2027 to 30 Sep 2027, 42.5% done');
      await picture('milestone');
      await tap('Edit milestone');
      await picture('milestone-form');
      await icon('Back');
      await tap('Language course');
      await picture('project');
      await icon('Add');
      await picture('add');
      await tap('A small step for one project');
      await picture('task-form');
      await icon('Due date, 14 Jun 2027');
      await picture('calendar');
      await icon('14 Jun 2027');
      await tap('Times a week');
      await picture('task-form-week');
      await tap('Once');
      await tap('Yes, a number');
      await page.getByText('Save task').scrollIntoViewIfNeeded();
      await tap('Save task');
      await picture('task-form-mistake');
      await icon('Back');
      await tap('Edit project');
      await picture('project-form');
    });
  }

  for (const colorScheme of ['light', 'dark']) {
    await way(`${colorScheme}-notes`, { colorScheme }, async ({ tap, icon, type, picture, page }) => {
      await page.getByText('Evaluate today').scrollIntoViewIfNeeded();
      await picture('-today');
      await icon('Evaluate');
      await type('Search notes', 'phone');
      await picture('');
      await icon('I checked my phone during deep work');
      await tap('Improved');
      await picture('-one');
      await icon('Back');
      await tap('Write a note');
      await picture('-new');
      await page.mouse.click(180, 20);
      await page.waitForTimeout(300);
      await tap('Weekly review');
      await picture('-review');
    });
    await way(`${colorScheme}-import`, { colorScheme }, async ({ tap, icon, type, picture, page }) => {
      await icon('Add');
      await tap('Import a plan');
      await tap('Show the example');
      await tap('Check it');
      await picture('');
      await tap('See the text');
      await type('Or paste it here', '{ "format": 1, "projects": [{ "name": "Trip to Japan", "tasks": [{ "title": "Buy a map", "repeat": "often" }] }, { "name": "Garden" }] }');
      await tap('Check it');
      await picture('-mistake');
    });
    await way(`${colorScheme}-gym`, { colorScheme }, async ({ tap, icon, type, picture, page }) => {
      await icon('Gym');
      await picture('');
      await page.getByText('All exercises').scrollIntoViewIfNeeded();
      await picture('-end');
      // A tap on the 3D body opens a muscle, and a drag turns the body.
      const body = page.getByLabel(/^Your body in 3D/);
      await body.click({ position: { x: 170, y: 185 } });
      await page.getByText('Quads').last().waitFor();
      await page.getByText('Points in the last 8 weeks').waitFor();
      await page.mouse.click(180, 20);
      await page.waitForTimeout(300);
      await tap('Back');
      await page.waitForTimeout(800);
      await picture('-back');
      const { x, y } = await body.boundingBox();
      await page.mouse.move(x + 190, y + 100);
      await page.mouse.down();
      await page.mouse.move(x + 290, y + 100, { steps: 8 });
      await page.mouse.up();
      await picture('-turned');
      await page.getByLabel(/^Chest, level/).click();
      await picture('-muscle');
      await page.mouse.click(180, 20);
      await page.waitForTimeout(300);
      await tap('Start session');
      await picture('-session');
      await icon('Squat');
      await icon('Set 1 done');
      await icon('More, Weight of set 2');
      await icon('Set 2 done');
      await picture('-sets');
      await page.getByText('Remove from this session').scrollIntoViewIfNeeded();
      await picture('-how');
      await icon('Back');
      await tap('Add exercises');
      await icon('Hip thrust');
      await picture('-pick');
      await tap('Add my own exercise');
      await type('Name', 'Rope climb');
      await tap('Save exercise');
      await picture('-own');
      await icon('Back');
      await tap('Add 1 exercise');
      await icon('Hip thrust');
      await icon('Set 1 done');
      await icon('Back');
      await tap('Finish session');
      await picture('-done');
      await icon('Back');
      await tap('See all sessions');
      await picture('-history');
      await tap('Thu 29 Apr, Day A');
      await picture('-log');
      await icon('Back');
      await icon('Back');
      await tap('Edit routine');
      await picture('-routine');
      await icon('Bench press');
      await picture('-exercise');
    });
  }

  await way('large-', { viewport: { width: 360, height: 640 } }, async ({ page, tap, icon, picture }) => {
    const enlarge = () => page.evaluate(largeText);
    await enlarge();
    await picture('today');
    await tap('Pick for tomorrow');
    await enlarge();
    await picture('pick');
    await icon('Back');
    await icon('Finish Practice test 1');
    await enlarge();
    await picture('result');
    await tap('Not finished yet');
    await icon('Milestones');
    await enlarge();
    await picture('milestones');
    await tap('Speak and travel');
    await enlarge();
    await picture('milestone');
    await tap('Language course');
    await enlarge();
    await picture('project');
    await tap('Add task');
    await enlarge();
    await picture('task-form');
    await icon('Back');
    await icon('Gym');
    await enlarge();
    await picture('gym');
    await tap('Start session');
    await enlarge();
    await picture('gym-session');
    await icon('Squat');
    await enlarge();
    await picture('gym-sets');
    await icon('Back');
    await icon('Back');
    await tap('Edit routine');
    await enlarge();
    await picture('gym-routine');
  });

  // [name, width, height, finished tasks], on the wallpapers that are the hardest to read on.
  const wallpapers = {
    night: 'linear-gradient(#1B2A63, #7C4A86 60%, #F08A5D)',
    light: 'linear-gradient(#E9F6FF, #FFFDF2)',
    busy: 'repeating-conic-gradient(#F4C542 0 20deg, #E4572E 0 40deg, #FFF 0 60deg, #17BEBB 0 80deg)',
  };
  for (const [name, width, height, finished] of WIDGETS) {
    db = new DatabaseSync(':memory:');
    const context = await browser.newContext({ viewport: { width: width + 32, height: height + 32 }, deviceScaleFactor: 2 });
    const page = await context.newPage();
    page.on('pageerror', (e) => problems.push(`${name}: ${e.message}`));
    await page.goto(`http://127.0.0.1:${server.address().port}/#widget,${width},${height},${finished}`);
    await page.evaluate(() => document.fonts.ready);
    if (PREVIEWS.includes(name)) {
      await page.locator('#app').screenshot({ path: join(root, 'assets', `${name}.png`), omitBackground: true, scale: 'css' });
    }
    await page.addStyleTag({ content: 'body { padding: 16px; box-sizing: border-box }' });
    for (const [wallpaper, background] of Object.entries(wallpapers)) {
      await page.evaluate((it) => (document.body.style.background = it), background);
      await page.screenshot({ path: join(out, `${name}-${wallpaper}.png`) });
    }
    await context.close();
  }

  await browser.close();
  server.close();
  if (problems.length > 0) {
    console.error(problems.join('\n'));
    process.exit(1);
  }
}

main();
