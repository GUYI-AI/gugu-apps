// WeRead's official Agent API (the 「微信读书 Skill」, github.com/Tencent/WeChatReading): one POST gateway, the person's own
// key (wrk-…, from 我 › 设置 › 微信读书 Skill or weread.qq.com/r/weread-skills). Field meanings follow that repository's
// skills/*.md; this file only reads and reshapes them into what a reader and an agent need.

export const GATEWAY = 'https://i.weread.qq.com/api/agent/gateway';
export const SKILL_VERSION = '1.0.6';
export const KEY_PAGE = 'https://weread.qq.com/r/weread-skills';
export const SETTINGS_FILE = 'settings.json';

export function parseSettings(text) {
  if (!text) return {};
  try { return JSON.parse(text) ?? {}; } catch { return {}; }
}

export class WereadError extends Error {
  constructor(message, code) { super(message); this.code = code; }
}

/** One gateway call: business parameters flat beside api_name (the docs' rule), errcode ≠ 0 is an error. */
export async function call(settings, apiName, params = {}) {
  const key = typeof settings.key === 'string' ? settings.key.trim() : '';
  if (!key) throw new WereadError('还没连上微信读书：在微信读书 App 的页面里贴上 API Key（wrk- 开头）。', 'no_key');
  const response = await fetch(settings.gateway_url || GATEWAY, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ api_name: apiName, ...params, skill_version: SKILL_VERSION }),
    signal: AbortSignal.timeout(20_000),
  });
  const text = await response.text();
  let body;
  try { body = JSON.parse(text); } catch { throw new WereadError(`微信读书返回了看不懂的内容（HTTP ${response.status}）`, 'bad_body'); }
  const errcode = body?.errcode ?? body?.errCode ?? 0;
  if (!response.ok || errcode) {
    const said = body?.errmsg ?? body?.errMsg ?? body?.message ?? `HTTP ${response.status}`;
    const auth = response.status === 401 || errcode === -2012 || errcode === -2010;
    throw new WereadError(auth ? `微信读书不认这个 API Key（${said}）：重新获取一个贴上` : `微信读书：${said}（${errcode || response.status}）`, auth ? 'auth' : 'api');
  }
  // Some answers wrap their fields in `data`; the documented ones are flat. Either way the caller sees the fields.
  return body.data && typeof body.data === 'object' && !Array.isArray(body.data) && !('books' in body) ? { ...body.data } : body;
}

const iso = (seconds) => (Number(seconds) > 0 ? new Date(Number(seconds) * 1000).toISOString() : null);
const rangeStart = (range) => Number(String(range ?? '').split('-')[0]) || 0;

function bookOf(raw = {}) {
  const b = raw.book ?? raw;
  return {
    bookId: String(raw.bookId ?? b.bookId ?? ''),
    title: b.title ?? '',
    author: b.author ?? '',
    cover: b.cover ?? null,
    readerLink: raw.readerLink ?? b.readerLink ?? null,
  };
}

/** The shelf, most recently read first (books only; audiobooks are albums and have no highlights). */
export async function shelf(settings) {
  const answer = await call(settings, '/shelf/sync');
  return (answer.books ?? [])
    .map((b) => ({ ...bookOf(b), category: b.category ?? null, lastRead: iso(b.readUpdateTime), finished: b.finishReading === 1 }))
    .sort((a, b) => String(b.lastRead ?? '').localeCompare(String(a.lastRead ?? '')));
}

/** Every book with notes, newest note first. `noteCount` is highlights, `reviewCount` thoughts and reviews (notes.md). */
export async function notebooks(settings, { limit = Infinity } = {}) {
  const books = [];
  let lastSort;
  for (let page = 0; page < 30 && books.length < limit; page++) {
    const answer = await call(settings, '/user/notebooks', { count: 50, ...(lastSort ? { lastSort } : {}) });
    const rows = answer.books ?? [];
    for (const row of rows) {
      books.push({
        ...bookOf(row),
        highlights: row.noteCount ?? 0,
        thoughts: row.reviewCount ?? 0,
        bookmarks: row.bookmarkCount ?? 0,
        progress: row.readingProgress ?? null,
        finished: row.markedStatus === 1,
        lastNote: iso(row.sort),
      });
    }
    if (answer.hasMore !== 1 || rows.length === 0) break;
    lastSort = rows.at(-1).sort;
  }
  return books.slice(0, limit);
}

async function allReviews(settings, bookId) {
  const reviews = [];
  let synckey = 0;
  for (let page = 0; page < 20; page++) {
    const answer = await call(settings, '/review/list/mine', { bookid: bookId, synckey, count: 50 });
    reviews.push(...(answer.reviews ?? []).map((r) => r.review ?? r));
    if (answer.hasMore !== 1 || !answer.synckey || answer.synckey === synckey) break;
    synckey = answer.synckey;
  }
  return reviews;
}

/**
 * One book's highlights and thoughts, in reading order and grouped by chapter: a thought written on a highlight hangs
 * under it (same range, or its `abstract` is the highlight's text); chapter and whole-book reviews stand on their own.
 */
export async function bookNotes(settings, bookId) {
  const [marks, reviews] = await Promise.all([call(settings, '/book/bookmarklist', { bookId }), allReviews(settings, bookId)]);
  const chapters = new Map();
  const chapter = (uid, idx, title) => {
    const key = String(uid ?? idx ?? 'book');
    if (!chapters.has(key)) chapters.set(key, { chapterUid: uid ?? null, idx: idx ?? null, title: title ?? '', items: [] });
    const c = chapters.get(key);
    if (!c.title && title) c.title = title;
    if (c.idx == null && idx != null) c.idx = idx;
    return c;
  };
  for (const c of marks.chapters ?? []) chapter(c.chapterUid, c.chapterIdx, c.title);
  const highlights = [];
  for (const m of marks.updated ?? []) {
    const item = { kind: 'highlight', id: String(m.bookmarkId ?? ''), text: m.markText ?? '', range: m.range ?? null, at: iso(m.createTime), thoughts: [] };
    highlights.push(item);
    chapter(m.chapterUid).items.push(item);
  }
  const bookReviews = [];
  for (const r of reviews) {
    const thought = { text: r.content ?? '', at: iso(r.createTime) };
    const on = highlights.find((h) => (r.range && h.range === r.range) || (r.abstract && h.text === r.abstract));
    if (on) { on.thoughts.push(thought); continue; }
    if (r.abstract || r.chapterUid != null || r.chapterName) {
      chapter(r.chapterUid, r.chapterIdx, r.chapterName).items.push({ kind: r.abstract ? 'highlight' : 'chapter_review', id: String(r.reviewId ?? ''), text: r.abstract ?? '', range: r.range ?? null, at: thought.at, thoughts: [thought] });
    } else {
      bookReviews.push({ ...thought, star: r.star ?? -1 });
    }
  }
  const ordered = [...chapters.values()]
    .filter((c) => c.items.length)
    .sort((a, b) => (a.idx ?? 1e9) - (b.idx ?? 1e9));
  for (const c of ordered) c.items.sort((a, b) => rangeStart(a.range) - rangeStart(b.range));
  return { book: bookOf(marks.book ?? { bookId }), chapters: ordered, bookReviews };
}

/** Where the person is in a book: percent, the chapter they are in (named from the table of contents), time spent. */
export async function progress(settings, bookId) {
  const [answer, toc] = await Promise.all([
    call(settings, '/book/getprogress', { bookId }),
    call(settings, '/book/chapterinfo', { bookId }).catch(() => null),
  ]);
  const p = answer.book ?? {};
  const ch = (toc?.chapters ?? []).find((c) => c.chapterUid === p.chapterUid);
  return {
    bookId,
    progress: p.progress ?? 0,
    chapter: ch ? { idx: ch.chapterIdx, title: ch.title } : null,
    // `recordReadingTime` is the read-aloud / recorded time (readdata.md: 「朗读/记录类阅读时长」), 0 for someone who reads the
    // text; the time actually spent reading comes from /readdata/detail (readingTime below). Unknown is null, never 0.
    readingSeconds: p.recordReadingTime > 0 ? p.recordReadingTime : null,
    lastRead: iso(p.updateTime),
    finished: p.progress === 100 && Boolean(p.finishTime),
  };
}

/** The newest highlights and thoughts across the books noted most recently: "the line I just marked". */
export async function recentNotes(settings, { limit = 10, books = 3 } = {}) {
  const recent = await notebooks(settings, { limit: books });
  const perBook = await Promise.all(recent.map((b) => bookNotes(settings, b.bookId).then((notes) => ({ b, notes }))));
  const items = [];
  for (const { b, notes } of perBook) {
    for (const c of notes.chapters) {
      for (const item of c.items) {
        const at = [item.at, ...item.thoughts.map((t) => t.at)].filter(Boolean).sort().at(-1) ?? null;
        items.push({ ...item, at, book: { bookId: b.bookId, title: b.title, author: b.author }, chapter: c.title });
      }
    }
  }
  return items.sort((x, y) => String(y.at ?? '').localeCompare(String(x.at ?? ''))).slice(0, limit);
}

/**
 * Time spent reading each book, all time: /readdata/detail overall's readLongest (seconds; its top 10, at least 5 minutes
 * each). A book not in it has no known time. A refused or failed read gives none rather than failing the page.
 */
export async function readingTimes(settings) {
  try {
    const answer = await call(settings, '/readdata/detail', { mode: 'overall' });
    return new Map((answer.readLongest ?? []).filter((r) => r.book?.bookId && r.readTime > 0).map((r) => [String(r.book.bookId), r.readTime]));
  } catch {
    return new Map();
  }
}

/**
 * Books read this week that are not on the shelf: someone who opens a book and reads without adding it has nothing in
 * /shelf/sync. /readdata/detail's weekly readLongest names them once they have 5 minutes in a book (its own cut-off);
 * WeRead's API has nothing for less. A refused or failed read gives none.
 */
async function readThisWeek(settings) {
  try {
    const answer = await call(settings, '/readdata/detail', { mode: 'weekly' });
    return (answer.readLongest ?? []).filter((r) => r.book?.bookId).map((r) => ({ ...bookOf(r.book), category: r.book.category ?? null, lastRead: null, finished: false }));
  } catch {
    return [];
  }
}

/**
 * What is being read: unfinished books on the shelf, most recently read first, each with its chapter and progress; with
 * none there, the books read this week without being on the shelf.
 */
export async function reading(settings, { count = 4 } = {}) {
  const [all, times] = await Promise.all([shelf(settings), readingTimes(settings)])
  const unfinished = all.filter((b) => !b.finished);
  const books = (unfinished.length ? unfinished : (await readThisWeek(settings)).filter((b) => !all.some((on) => on.bookId === b.bookId))).slice(0, count);
  return Promise.all(books.map((b) => progress(settings, b.bookId)
    .then((p) => ({ ...b, ...p, lastRead: p.lastRead ?? b.lastRead, readingSeconds: times.get(b.bookId) ?? p.readingSeconds }))
    .catch(() => ({ ...b, progress: null, chapter: null, readingSeconds: times.get(b.bookId) ?? null }))));
}

/**
 * WeRead's `newRating` as the percent of raters who recommend the book. Its docs give two scales: search.md and
 * discover.md say 0–100, while /book/info answers in thousandths (873 for 87.3%). Above 100 it can only be thousandths;
 * up to 100 it is read as the percent the docs name. Anything that still is not a percent is unknown, never shown.
 */
export function percentRecommended(newRating) {
  const n = Number(newRating);
  if (!Number.isFinite(n) || n <= 0) return null;
  const percent = n > 100 ? n / 10 : n;
  return percent <= 100 ? Math.round(percent * 10) / 10 : null;
}

const clip = (text, n) => { const t = String(text ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n)}…` : t; };

/**
 * What an agent should know about a book before explaining a line of it, in one round: what the book is (intro, table
 * of contents with where the person is), all their own highlights and thoughts, the passages most readers highlighted,
 * and a few public reviews. No book text: the API has none. Long fields are clipped so it stays readable in one go.
 */
export async function bookContext(settings, bookId) {
  const soft = (promise) => promise.catch(() => null);
  const [info, toc, where, notes, popular, reviews] = await Promise.all([
    soft(call(settings, '/book/info', { bookId })),
    soft(call(settings, '/book/chapterinfo', { bookId })),
    soft(call(settings, '/book/getprogress', { bookId })),
    bookNotes(settings, bookId),
    soft(call(settings, '/book/bestbookmarks', { bookId })),
    soft(call(settings, '/review/list', { bookId, reviewListType: 1, count: 5 })),
  ]);
  const current = where?.book?.chapterUid;
  const chapterTitle = new Map((toc?.chapters ?? []).map((c) => [c.chapterUid, c.title]));
  return {
    book: {
      ...bookOf({ ...(info ?? {}), bookId }),
      translator: info?.translator ?? null,
      category: info?.category ?? null,
      publisher: info?.publisher ?? null,
      intro: clip(info?.intro, 600) || null,
      rating: percentRecommended(info?.newRating),
    },
    progress: where?.book ? { percent: where.book.progress ?? 0, chapter: chapterTitle.get(current) ?? null } : null,
    contents: (toc?.chapters ?? []).filter((c) => (c.level ?? 1) <= 2).slice(0, 120)
      .map((c) => ({ idx: c.chapterIdx, title: c.title, level: c.level ?? 1, ...(c.chapterUid === current ? { current: true } : {}) })),
    myNotes: notes.chapters.map((c) => ({ chapter: c.title, items: c.items.map((i) => ({ text: i.text, thoughts: i.thoughts.map((t) => t.text) })) })),
    myReviews: notes.bookReviews.map((r) => r.text),
    popularHighlights: (popular?.items ?? []).slice(0, 10).map((i) => ({ text: clip(i.markText, 200), readers: i.totalCount ?? null, chapter: chapterTitle.get(i.chapterUid) ?? null })),
    publicReviews: {
      summary: [reviews?.deepVRecommendInfo?.title, reviews?.deepVRecommendInfo?.subtitle].filter(Boolean).join('，') || null,
      top: (reviews?.reviews ?? []).slice(0, 5).map((r) => r.review?.review ?? r.review ?? {}).filter((r) => r.content)
        .map((r) => ({ text: clip(r.content, 240), stars: r.star > 0 ? r.star / 20 : null })),
    },
  };
}

const COVER_MAX_BYTES = 400_000;

/**
 * A cover's picture as a data: URL. The page cannot load it itself: an App page only loads pictures from hosts its
 * manifest declares, and WeRead does not document which hosts serve its covers. The program fetches it instead — https
 * only (or the gateway's own origin, for the fake one), a picture, of a cover's size.
 */
export async function coverData(settings, url) {
  let target;
  try { target = new URL(String(url)); } catch { throw new WereadError('封面地址不是一个网址', 'args'); }
  if (target.protocol !== 'https:' && target.origin !== new URL(settings.gateway_url || GATEWAY).origin) throw new WereadError('封面地址不是 https', 'args');
  const response = await fetch(target, { signal: AbortSignal.timeout(10_000) });
  const type = (response.headers.get('content-type') ?? '').split(';')[0].trim();
  if (!response.ok || !type.startsWith('image/')) throw new WereadError(`没取到封面（HTTP ${response.status}${type ? `，${type}` : ''}）`, 'cover');
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.byteLength > COVER_MAX_BYTES) throw new WereadError(`封面太大（${bytes.byteLength} 字节）`, 'cover');
  return { data: `data:${type};base64,${bytes.toString('base64')}` };
}

/** A book WeRead's store answers with (search.md, discover.md): what a list row shows, and what opens it. */
function storeBook(raw = {}) {
  const info = raw.bookInfo ?? raw.book?.bookInfo ?? raw;
  const rated = raw.newRating ?? info.newRating;
  return {
    ...bookOf(info),
    deepLink: info.deepLink ?? raw.deepLink ?? null,
    category: info.category ?? null,
    intro: clip(info.intro, 160) || null,
    rating: percentRecommended(rated),
    ratingLabel: (raw.newRatingDetail ?? info.newRatingDetail)?.title ?? null,
    readers: raw.readingCount ?? info.readingCount ?? null,
    reason: raw.reason ?? info.reason ?? null,
    ...((info.soldout ?? raw.soldout) === 1 ? { soldout: true } : {}),
  };
}

/** What `scope` means in /store/search (search.md). An answer's groups carry scopes of their own, never filtered on. */
export const SEARCH_SCOPES = { all: 0, ebook: 10, web_novel: 16, audio: 14, author: 6, full_text: 12, book_list: 13 };

/**
 * WeRead's store searched for a keyword. Only the keyword goes to WeRead: the `context` its docs ask an agent for (the
 * person's own sentence) is filled with the keyword again, so nothing else they said leaves this computer.
 * `next` is what to pass back as `after` for the following page; null when there is none.
 */
export async function search(settings, { keyword, scope = 'ebook', after = 0, count } = {}) {
  const word = String(keyword ?? '').trim();
  if (!word) throw new WereadError('要给搜索词（keyword）', 'args');
  if (!(scope in SEARCH_SCOPES)) throw new WereadError(`scope 只能是 ${Object.keys(SEARCH_SCOPES).join(' / ')}`, 'args');
  const answer = await call(settings, '/store/search', { keyword: word, context: word, scope: SEARCH_SCOPES[scope], maxIdx: after, ...(count ? { count } : {}) });
  const groups = (answer.results ?? []).filter((group) => (group.books ?? []).length)
    .map((group) => ({ title: group.title ?? '', books: group.books.map(storeBook), last: group.books.at(-1).searchIdx ?? null }));
  const last = groups.at(-1)?.last ?? null;
  return {
    keyword: word,
    groups: groups.map(({ title, books }) => ({ title, books })),
    next: answer.hasMore === 1 && last != null ? last : null,
  };
}

// What WeRead is told a recommendation is for, instead of the person's own words.
const RECOMMEND_CONTEXT = '为你推荐';
const SIMILAR_CONTEXT = '相似书推荐';

/**
 * Books WeRead recommends: for the person (its 「为你推荐」), or — with a bookId — books like that one. `next` goes back as
 * `after` for more ({ after, session } for similar books, whose paging is a session of its own); null when there is none.
 */
export async function recommend(settings, { bookId, after = 0, session, count = 12 } = {}) {
  if (bookId) {
    // count and maxIdx are required here (discover.md): the call fails without them.
    const answer = await call(settings, '/book/similar', { bookId: String(bookId), context: SIMILAR_CONTEXT, count, maxIdx: after, ...(session ? { sessionId: session } : {}) });
    const rows = answer.booksimilar?.books ?? [];
    const last = rows.at(-1)?.idx ?? null;
    return { like: String(bookId), books: rows.map(storeBook), next: rows.length && last != null ? { after: last, session: answer.booksimilar?.sessionId ?? null } : null };
  }
  const answer = await call(settings, '/book/recommend', { context: RECOMMEND_CONTEXT, count, maxIdx: after });
  const rows = answer.books ?? [];
  const last = rows.at(-1)?.searchIdx ?? null;
  return { books: rows.map(storeBook), next: rows.length && last != null ? { after: last } : null };
}

/** A book named by id or by (part of) its title, looked up among books with notes, then the shelf. */
export async function resolveBook(settings, { bookId, title } = {}) {
  if (bookId) return String(bookId);
  const name = String(title ?? '').replace(/[《》\s]/g, '');
  if (!name) throw new WereadError('要给 bookId 或书名（title）', 'args');
  const pools = [() => notebooks(settings), () => shelf(settings)];
  for (const pool of pools) {
    const hit = (await pool()).find((b) => b.title.replace(/\s/g, '').includes(name));
    if (hit) return hit.bookId;
  }
  throw new WereadError(`书架和笔记里没找到《${name}》`, 'not_found');
}
