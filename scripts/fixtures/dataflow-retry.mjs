// Run with Playwright and Chromium installed: node --test scripts/fixtures/dataflow-retry.mjs
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser?.close(); });

async function open(t, framed = false) {
  const page = await browser.newPage({ hasTouch: true, viewport: { width: 1280, height: 800 } });
  t.after(() => page.close());
  page.setDefaultTimeout(5000);
  const root = new URL('../../sources/dataflow/web/', import.meta.url);
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.origin !== 'https://dataflow.test') return route.abort();
    if (url.pathname === '/host.html') return route.fulfill({
      contentType: 'text/html',
      body: '<button id="before">Previous</button><iframe src="/index.html" width="405" height="620"></iframe><button id="after">Next</button>',
    });
    const file = new URL('.' + url.pathname, root);
    return file.href.startsWith(root.href) ? route.fulfill({ path: fileURLToPath(file) }) : route.abort();
  });
  await page.addInitScript(() => {
    window.requests = 0;
    window.clicks = [];
    document.addEventListener('click', event => {
      window.clicks.push([event.target.tagName, event.detail, event.isTrusted]);
    }, true);
    window.gugu = {
      getContext: async () => ({ locale: 'en-US' }),
      onContextChanged: () => () => {},
      callProgram: async () => {
        window.requests++;
        if (window.hold) await new Promise(resolve => { window.release = resolve; });
        throw new Error('The runtime is missing');
      },
    };
  });
  await page.goto(framed ? 'https://dataflow.test/host.html' : 'https://dataflow.test/index.html');
  const app = framed ? page.frames().find(frame => frame.parentFrame()) : page;
  const retry = app.locator('.startup-notice button');
  const ready = () => app.waitForSelector('.startup-notice button:enabled');
  await ready();
  return { page, app, retry, ready };
}

for (const miss of [true, false]) {
  test(miss ? 'touching beside Retry does not consume a retry' : 'two taps on Retry start one attempt', async t => {
    const { page, app, retry, ready } = await open(t);
    const { x, y, height } = await retry.boundingBox();
    const tap = offset => page.touchscreen.tap(x + offset, y + height / 2);
    await tap(miss ? -15 : 4);
    await ready();
    await tap(4);
    await ready();
    const { requests, clicks } = await app.evaluate(() => ({ requests: window.requests, clicks: window.clicks }));
    assert.deepEqual(clicks, [[miss ? 'MAIN' : 'BUTTON', 1, true], ['BUTTON', 2, true]]);
    assert.equal(requests, 2, 'initial request plus the first actual Retry');
  });
}

test('a tap on disabled Retry does not consume the first enabled tap', async t => {
  const { page, app, retry, ready } = await open(t);
  const { x, y, width, height } = await retry.boundingBox();
  const tap = () => page.touchscreen.tap(x + width / 2, y + height / 2);
  await app.evaluate(() => { window.hold = true; });
  await retry.press('Enter');
  await app.waitForFunction(() => !!window.release);
  assert.equal(await retry.isDisabled(), true);
  await tap();
  assert.equal(await app.evaluate(() => window.requests), 2);
  await app.evaluate(() => { window.hold = false; window.release(); });
  await ready();
  await tap();
  await ready();
  assert.equal(await app.evaluate(() => window.requests), 3);
});

for (const key of ['Enter', 'Space']) {
  for (const mode of ['immediate failure', 'delayed failure', 'focus moved']) {
    test(key + ' preserves keyboard position after ' + mode, async t => {
      const { page, app, retry, ready } = await open(t, true);
      await page.locator('#before').focus();
      await page.keyboard.press('Tab');
      assert.ok(await retry.evaluate(button => button.matches(':focus')));
      if (mode !== 'immediate failure') await app.evaluate(() => { window.hold = true; });
      await page.keyboard.press(key);
      if (mode !== 'immediate failure') {
        await app.waitForFunction(() => !!window.release);
        if (mode === 'focus moved') await page.locator('#after').focus();
        await app.evaluate(() => window.release());
      }
      await ready();
      assert.equal(await app.evaluate(() => window.requests), 2);
      if (mode === 'focus moved') {
        assert.ok(await page.locator('#after').evaluate(button => button.matches(':focus')));
      } else {
        await page.keyboard.press('Tab');
        assert.ok(await retry.evaluate(button => button.matches(':focus')));
      }
    });
  }
}
