import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

async function mount(t, name, language = 'en') {
  const htmlUrl = new URL('../app/feedback.html', import.meta.url);
  const html = await readFile(htmlUrl, 'utf8');
  const page = new URL(html.match(/<script type="module" src="([^"]+)"/)[1], htmlUrl);
  page.search = name;
  const caption = { hidden: true, textContent: '' }, canvas = { style: { visibility: 'hidden' } };
  const initial = Promise.withResolvers();
  let change;
  for (const [key, value] of Object.entries({
    document: { getElementById: id => ({ caption, cursor: canvas })[id] },
    window: { gugu: { onContextChanged: fn => { change = fn; }, getContext: () => initial.promise } },
    navigator: { language },
  })) {
    const prior = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => prior ? Object.defineProperty(globalThis, key, prior) : delete globalThis[key]);
  }
  await import(page);
  return { caption, canvas, initial, change };
}

test('cold feedback read failure says what failed instead of hiding everything; a later context recovers', async t => {
  const s = await mount(t, 'cold', 'zh-CN');
  s.initial.reject(new Error('private synthetic fixture detail'));
  await new Promise(setImmediate);
  assert.equal(s.caption.hidden, false, 'the feedback caption must show the failure');
  assert.equal(s.caption.textContent, '无法显示浏览器操作反馈');
  assert.equal(s.canvas.style.visibility, 'hidden');
  s.change({ surface: { data: { action: { label: '打开页面' } } } });
  assert.equal(s.caption.textContent, '打开页面');
});

test('a late initial rejection cannot hide current feedback', async t => {
  const s = await mount(t, 'overtaken');
  s.change({ surface: { data: { action: { label: 'Opening the page' } } } });
  s.initial.reject(new Error('late synthetic failure'));
  await new Promise(setImmediate);
  assert.equal(s.caption.hidden, false);
  assert.equal(s.caption.textContent, 'Opening the page');
});

test('successful empty context stays quiet', async t => {
  const s = await mount(t, 'empty');
  s.initial.resolve({});
  await new Promise(setImmediate);
  assert.equal(s.caption.hidden, true);
});

test('feedback failure uses the English caption without printing host errors', async t => {
  const s = await mount(t, 'english');
  s.initial.reject(new Error('private synthetic fixture detail'));
  await new Promise(setImmediate);
  assert.equal(s.caption.hidden, false);
  assert.equal(s.caption.textContent, 'Could not show browser activity');
});

for (const [locale, browserLanguage, expected] of [
  ['zh-CN', 'en-US', '无法显示浏览器操作反馈'],
  ['en-US', 'zh-CN', 'Could not show browser activity'],
]) {
  test(`a render failure after context loads follows the host locale ${locale}`, async t => {
    const s = await mount(t, `render-${locale}`, browserLanguage);
    s.initial.resolve({ locale, surface: { data: { action: { label: 'Previously visible' } } } });
    await new Promise(setImmediate);
    assert.equal(s.caption.textContent, 'Previously visible');

    // Exercise the actual cursor renderer's Canvas initialization, not a mock render function.
    s.canvas.getContext = () => { throw new Error('synthetic canvas unavailable'); };
    assert.doesNotThrow(() => s.change({ locale, surface: { data: { cursor: { x: 1, y: 2 } } } }));
    assert.equal(s.caption.hidden, false);
    assert.equal(s.caption.textContent, expected);
    assert.equal(s.canvas.style.visibility, 'hidden');

    s.change({ locale, surface: { data: {} } });
    assert.equal(s.caption.hidden, true);
  });
}
