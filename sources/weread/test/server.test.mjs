import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import readline from 'node:readline';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { COVER_PNG, KEY, NEW_READER_KEY, OFF_SHELF_KEY, startFakeGateway } from './fake-gateway.mjs';
import { percentRecommended } from '../app/weread.mjs';

const SERVER = fileURLToPath(new URL('../app/server.mjs', import.meta.url));
let gateway;
let dataDir;
let program;
let nextId = 0;
const waiting = new Map();

const setKey = (settings) => writeFileSync(join(dataDir, 'settings.json'), JSON.stringify(settings));
const rpc = (method, params) => new Promise((resolve) => {
  const id = ++nextId;
  waiting.set(id, resolve);
  program.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
});
const tool = async (name, args = {}) => (await rpc('tools/call', { name, arguments: args })).result;

before(async () => {
  gateway = await startFakeGateway();
  dataDir = mkdtempSync(join(tmpdir(), 'weread-app-'));
  program = spawn(process.execPath, [SERVER], { env: { ...process.env, GUGU_EXTENSION_DATA_DIR: dataDir }, stdio: ['pipe', 'pipe', 'inherit'] });
  readline.createInterface({ input: program.stdout }).on('line', (line) => {
    const message = JSON.parse(line);
    waiting.get(message.id)?.(message);
    waiting.delete(message.id);
  });
  const init = await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '0' } });
  assert.equal(init.result.serverInfo.name, 'weread');
  assert.match(init.result.instructions, /weread_recent_notes/);
});

after(async () => {
  program.kill();
  await gateway.close();
  rmSync(dataDir, { recursive: true, force: true });
});

test('agents get the reading tools; the page tools are marked for the page only', async () => {
  const { tools } = (await rpc('tools/list', {})).result;
  const names = tools.map((t) => t.name);
  for (const name of ['weread_reading', 'weread_recent_notes', 'weread_notebooks', 'weread_book_notes', 'weread_book_context', 'weread_progress', 'weread_shelf', 'weread_search', 'weread_recommend', 'weread_api']) {
    assert.ok(names.includes(name), name);
  }
  for (const name of ['page_home', 'page_book', 'page_cover', 'page_status']) {
    assert.deepEqual(tools.find((t) => t.name === name)._meta.ui.visibility, ['app']);
  }
  assert.ok(tools.every((t) => t.annotations.readOnlyHint));
});

test('without a key every tool says how to connect', async () => {
  setKey({});
  const result = await tool('weread_reading');
  assert.equal(result.isError, true);
  assert.match(result.content[0].text, /API Key/);
  assert.deepEqual((await tool('page_status')).structuredContent.connected, false);
});

test('a key WeRead refuses is said as such', async () => {
  setKey({ key: 'wrk-wrong', gateway_url: gateway.url });
  const result = await tool('page_status');
  assert.equal(result.isError, true);
  assert.equal(result.structuredContent.code, 'auth');
});

test('recent notes: newest first across books, with the person\'s thought on the highlight', async () => {
  setKey({ key: KEY, gateway_url: gateway.url });
  const { items } = (await tool('weread_recent_notes', { limit: 4 })).structuredContent;
  assert.equal(items.length, 4);
  assert.equal(items[0].book.title, '思考，快与慢');
  assert.equal(items[0].chapter, '第 11 章 锚定效应');
  assert.match(items[0].thoughts[0].text, /谈薪/);
  const times = items.map((i) => i.at);
  assert.deepEqual([...times].sort().reverse(), times);
});

test('a book by title: chapters in reading order, thoughts under their highlights, the book review apart', async () => {
  const notes = (await tool('weread_book_notes', { title: '《思考，快与慢》' })).structuredContent;
  assert.equal(notes.book.title, '思考，快与慢');
  assert.deepEqual(notes.chapters.map((c) => c.idx), [1, 2, 11]);
  const anchoring = notes.chapters.at(-1);
  assert.deepEqual(anchoring.items.map((i) => i.range), ['2210-2266', '2402-2440']);
  assert.equal(anchoring.items[0].thoughts.length, 1);
  assert.equal(anchoring.items[1].thoughts.length, 0);
  assert.equal(notes.bookReviews.length, 1);
  assert.equal(notes.bookReviews[0].star, 5);
});

test('reading: unfinished books, most recent first, with the chapter named from the table of contents', async () => {
  const { items } = (await tool('weread_reading')).structuredContent;
  assert.deepEqual(items.map((b) => b.title), ['思考，快与慢', '深入理解计算机系统', '国富论', '置身事内']);
  assert.equal(items[0].progress, 37);
  assert.equal(items[0].chapter.title, '第 11 章 锚定效应');
  // Time spent reading is readdata's readLongest, not getprogress' recordReadingTime (the read-aloud time, 0 here).
  assert.equal(items[0].readingSeconds, 9 * 3600 + 25 * 60);
  assert.equal(items.find((b) => b.title === '置身事内').readingSeconds, null);
  assert.equal((await tool('weread_progress', { title: '思考' })).structuredContent.readingSeconds, null);
});

test('page_home is the page\'s one round; notebooks and progress answer too', async () => {
  const home = (await tool('page_home')).structuredContent;
  assert.equal(home.connected, true);
  assert.equal(home.reading[0].title, '思考，快与慢');
  assert.ok(home.recent.length > 0);
  const { items } = (await tool('weread_notebooks')).structuredContent;
  assert.equal(items.length, 4);
  assert.equal((await tool('weread_progress', { title: '三体' })).structuredContent.finished, true);
  assert.equal((await tool('weread_book_notes', { title: '不存在的书' })).isError, true);
});

test('a book on the shelf with no notes: an empty book, not an error', async () => {
  const notes = (await tool('weread_book_notes', { title: '国富论' })).structuredContent;
  assert.equal(notes.chapters.length, 0);
  assert.equal(notes.bookReviews.length, 0);
});

test('book context: what the book is, where the person is, their notes, popular lines and reviews, clipped', async () => {
  const c = (await tool('weread_book_context', { title: '思考，快与慢' })).structuredContent;
  assert.equal(c.book.title, '思考，快与慢');
  assert.ok(c.book.intro.length <= 601 && c.book.intro.endsWith('…'));
  assert.equal(c.book.rating, 87.3);
  assert.equal(c.contents.find((ch) => ch.current).title, '第 11 章 锚定效应');
  assert.equal(c.progress.chapter, '第 11 章 锚定效应');
  assert.equal(c.myNotes.at(-1).items[0].thoughts[0], '谈薪的时候是不是也这样？谁先报价谁占便宜？');
  assert.equal(c.popularHighlights[0].readers, 12034);
  assert.match(c.publicReviews.summary, /资深会员/);
  assert.equal(c.publicReviews.top[0].stars, 5);
});

test('every gateway call carries skill_version with its parameters flat, as the official docs require', async () => {
  await tool('weread_api', { api_name: '/_list' });
  assert.ok(gateway.calls.length > 5);
  for (const body of gateway.calls) {
    assert.equal(body.skill_version, '1.0.6');
    assert.equal(body.params, undefined);
  }
  assert.ok(gateway.calls.some((b) => b.api_name === '/review/list/mine' && b.bookid));
});

test('search: one page of the store, the next page from `next`, and only the keyword sent to WeRead', async () => {
  setKey({ key: KEY, gateway_url: gateway.url });
  gateway.calls.length = 0;
  const first = (await tool('weread_search', { keyword: '三体' })).structuredContent;
  assert.deepEqual(first.groups.map((g) => g.title), ['电子书']);
  assert.deepEqual(first.groups[0].books.map((b) => b.title), ['三体全集', '三体 2：黑暗森林']);
  assert.deepEqual({ ...first.groups[0].books[0], intro: undefined }, { bookId: '4400001', title: '三体全集', author: '刘慈欣', cover: '',
    readerLink: 'https://weread.qq.com/web/reader/4400001', deepLink: 'weread://bookDetail?bookId=4400001', category: '科幻', intro: undefined,
    rating: 93.4, ratingLabel: '好评如潮', readers: 124000, reason: null });
  assert.equal(first.next, 2);
  const second = (await tool('weread_search', { keyword: '三体', after: first.next })).structuredContent;
  assert.deepEqual(second.groups[0].books.map((b) => [b.title, b.soldout ?? false, b.readerLink]), [['读懂三体', true, null]]);
  assert.equal(second.next, null);
  // The docs ask for the person's own sentence as `context`; the keyword is all that is sent.
  assert.deepEqual(gateway.calls.map(({ api_name, keyword, context, scope, maxIdx }) => ({ api_name, keyword, context, scope, maxIdx })), [
    { api_name: '/store/search', keyword: '三体', context: '三体', scope: 10, maxIdx: 0 },
    { api_name: '/store/search', keyword: '三体', context: '三体', scope: 10, maxIdx: 2 }]);
});

test('search: nothing found is an empty answer; no keyword and an unknown scope are refused', async () => {
  const none = (await tool('weread_search', { keyword: '没有这本书' })).structuredContent;
  assert.deepEqual(none, { keyword: '没有这本书', groups: [], next: null });
  assert.equal((await tool('weread_search', { keyword: '  ' })).isError, true);
  const scope = await tool('weread_search', { keyword: '三体', scope: 'everything' });
  assert.equal(scope.isError, true);
  assert.match(scope.content[0].text, /scope/);
});

test('recommend: WeRead\'s picks for the person with its reasons, and books like one by its title on the shelf', async () => {
  gateway.calls.length = 0;
  const mine = (await tool('weread_recommend')).structuredContent;
  assert.equal(mine.books.length, 5);
  assert.deepEqual([mine.books[0].title, mine.books[0].reason, mine.books[0].ratingLabel], ['三体全集', '（示例理由）因为你读过思考，快与慢', '力荐']);
  assert.deepEqual(mine.next, { after: 5 });
  assert.deepEqual((await tool('weread_recommend', { after: 5 })).structuredContent, { books: [], next: null });
  const like = (await tool('weread_recommend', { title: '置身事内' })).structuredContent;
  assert.equal(like.like, '3300003');
  assert.equal(like.books[0].bookId, '4400001');
  assert.deepEqual(like.next, { after: 5, session: 'sim-1' });
  const sent = gateway.calls.filter((c) => ['/book/recommend', '/book/similar'].includes(c.api_name));
  assert.deepEqual(sent.map((c) => c.context), ['为你推荐', '为你推荐', '相似书推荐']);
  assert.deepEqual([sent[2].count, sent[2].maxIdx, sent[2].bookId], [12, 0, '3300003']);
});

test('a rating is a percent on either scale WeRead documents, and never a number that is not one', async () => {
  assert.deepEqual([873, 92, 100, 1000, 0, -3, 8900, undefined, 'x'].map(percentRecommended), [87.3, 92, 100, 100, null, null, null, null, null]);
  const { books } = (await tool('weread_recommend')).structuredContent;
  assert.deepEqual(books.map((b) => b.rating), [93.4, 94.1, 81.2, 90.5, 92]);
});

test('someone new to WeRead: an empty shelf and no notes are empty answers, not errors, and recommendations still come', async () => {
  setKey({ key: NEW_READER_KEY, gateway_url: gateway.url });
  const home = await tool('page_home');
  assert.equal(home.isError, undefined, home.content[0].text);
  assert.deepEqual(home.structuredContent, { connected: true, reading: [], recent: [] });
  assert.equal((await tool('weread_recommend')).structuredContent.books.length, 5);
  setKey({ key: KEY, gateway_url: gateway.url });
});

test('a cover is fetched for the page as a data: URL; what is not a picture, or not https, is refused', async () => {
  setKey({ key: KEY, gateway_url: gateway.url });
  const origin = new URL(gateway.url).origin;
  const cover = (await tool('page_cover', { url: `${origin}/cover/1.png` })).structuredContent;
  assert.equal(cover.data, `data:image/png;base64,${COVER_PNG.toString('base64')}`);
  const missing = await tool('page_cover', { url: `${origin}/cover/none.png` });
  assert.equal(missing.isError, true);
  assert.match(missing.content[0].text, /没取到封面（HTTP 404/);
  const plain = await tool('page_cover', { url: 'http://example.com/cover.png' });
  assert.equal(plain.isError, true);
  assert.match(plain.content[0].text, /不是 https/);
});

test('a book read this week without being on the shelf is what is being read, when the shelf has none', async () => {
  setKey({ key: OFF_SHELF_KEY, gateway_url: gateway.url });
  const { reading } = (await tool('page_home')).structuredContent;
  assert.deepEqual(reading.map((b) => [b.title, b.author, b.progress]), [['万历十五年', '黄仁宇', 3]]);
  setKey({ key: KEY, gateway_url: gateway.url });
  const onShelf = (await tool('weread_reading')).structuredContent.items;
  assert.ok(!onShelf.some((b) => b.title === '万历十五年'), 'a shelf with unfinished books is not added to');
});
