import { isChinese } from './words.js';
import { parse } from '@marcbachmann/cel-js';

// 大汗's rules, one a line, shaped as gugu's folder rules (gugu-supabase docs/folder-rules.md): `#` comments, `if` /
// `unless` before the condition, the message after `:`. Conditions are the folder rules' CEL subset, parsed by the CEL
// library the folder rules were cross-checked with; its errors are the folder rules' sentences.
//
//   wake [after 10m] [every 30m] [max 3] [where <condition>] if|unless <condition> [: "message"]
//        A wake-up, named by its message (else its own text). It is sent once the condition has held for `after`,
//        again every `every` while it holds, at most `max` times for one incident (the same lanes in the same state);
//        the condition clearing, or another incident, starts the count again. `where` picks the lanes it looks at:
//        `count` counts them only.
//   where <condition>            the lanes the board shows at all
//   hide if|unless <condition>   lanes the board folds away
//   columns <variable>...  ·  group <variable>  ·  every 2m

export function defaultConfig(locale) {
  const zh = isChinese(locale);
  return `# ${zh ? '看板' : 'Board'}
columns title machine state_label idle_minutes pending parent model
group machine
hide if state == "idle" && idle_minutes > 120
every 2m

# ${zh ? '唤醒规则' : 'Wake rules'}
wake every 30m max 3 if state == "error" : "${zh ? '车道报错' : 'An agent reported an error'}"
wake after 2m every 15m max 3 if state == "needs_user" : "${zh ? '车道在等人批准或回答' : 'An agent needs your approval or answer'}"
wake every 60m max 2 if state == "running" && idle_minutes > 45 : "${zh ? '车道超过 45 分钟没动静' : 'No activity for over 45 minutes'}"
wake every 60m max 2 if state == "parked" && idle_minutes > 120 : "${zh ? '后台任务超过 2 小时没变化' : 'Background task unchanged for over 2 hours'}"
wake every 30m max 3 if failure != "" : "${zh ? '车道的 engine 自己挂了' : 'An agent engine stopped unexpectedly'}"
wake after 5m every 60m max 2 if count.unreached > 0 : "${zh ? '有机器读不到' : 'A device could not be reached'}"
`;
}
export const DEFAULT_CONFIG = defaultConfig('zh-CN');

// What the person sees: the host's `presentation` (API 75), drawn by the same presentAgentStatus as gugu's sidebar.
// Only the words are here: gugu's zh-CN agentStatus catalog for its label keys.
const LABEL_ZH = {
  running: '运行中', parked: '后台运行中', needsApproval: '等你批准', needsAnswer: '等你回答', needsPlanReview: '等你看计划',
  needsAction: '需要你处理', error: '出错了', done: '做完了', idle: '空闲', online: '在线', none: '状态不可用',
};

const LABEL_EN = {
  running: 'Running', parked: 'In background', needsApproval: 'Needs approval', needsAnswer: 'Needs an answer',
  needsPlanReview: 'Needs plan review', needsAction: 'Needs attention', error: 'Error', done: 'Done', idle: 'Idle',
  online: 'Online', none: 'Unavailable',
};
export const stateLabel = (label, locale) => (isChinese(locale) ? LABEL_ZH : LABEL_EN)[label] ?? label;

const LANE = {
  id: 'string', title: 'string', state: 'string', state_label: 'string', status: 'string', detail: 'string',
  failure: 'string', machine: 'string', model: 'string', provider: 'string', transport: 'string', parent: 'string',
  parent_id: 'string', idle_minutes: 'int', pending: 'int', queued: 'int', is_generating: 'bool',
};
// `count.<key>`: how many of the lanes in view are in that state — the sidebar's sections too: `working` (running and
// parked) and `needs_you` (needs_user and error).
export const COUNT_KEYS = ['running', 'parked', 'needs_user', 'error', 'done', 'idle', 'online', 'none', 'working', 'needs_you', 'total', 'unreached'];
export const VARIABLES = { ...LANE, ...Object.fromEntries(COUNT_KEYS.map((k) => [`count.${k}`, 'int'])) };
const VAR_LIST = Object.keys(LANE).concat('count.<state>').join(', ');

/** A lane as the rules read it. A value the host cannot read (a remote lane's live counters) is absent. */
export function laneVars(a, rows, now) {
  const times = [a.lastActionAt, a.updatedAt].map((t) => (t ? Date.parse(t) : NaN)).filter(Number.isFinite);
  if (!a.presentation) throw new Error('this gugu is older than App API 75: its agent rows carry no presentation');
  const { tone: state, label } = a.presentation;
  const parent = a.parentAgentId ? rows.find((r) => r.agentId === a.parentAgentId) : null;
  const v = {
    id: a.agentId, title: a.title ?? '', state, state_label: LABEL_ZH[label] ?? label, status: a.status ?? '', detail: a.detail ?? '',
    failure: a.failure?.kind ?? '', machine: a.deviceLabel ?? 'here', model: a.modelLabel ?? a.model ?? '',
    provider: a.providerId ?? '', transport: a.transport ?? '', parent: parent?.title ?? '', parent_id: a.parentAgentId ?? '',
  };
  if (times.length) v.idle_minutes = Math.floor((now - Math.max(...times)) / 60e3);
  if (a.pendingPermissionCount != null) v.pending = a.pendingPermissionCount;
  if (a.queuedPromptCount != null) v.queued = a.queuedPromptCount;
  if (a.isGenerating != null) v.is_generating = a.isGenerating;
  return v;
}

export function counts(lanes, unreached) {
  const count = Object.fromEntries(COUNT_KEYS.map((k) => [k, 0]));
  for (const v of lanes) {
    count[v.state] = (count[v.state] ?? 0) + 1;
    if (v.state === 'running' || v.state === 'parked') count.working += 1;
    if (v.state === 'needs_user' || v.state === 'error') count.needs_you += 1;
  }
  count.total = lanes.length;
  count.unreached = unreached;
  return count;
}

// ---- conditions ----

class RuleError extends Error {
  constructor(at, message) { super(message); this.at = at; }
}
const KIND = (v) => v;
const MAX_NODES = 64;
const MAX_DEPTH = 16;
const METHODS = ['matches', 'startsWith', 'endsWith', 'contains', 'size'];
const ORDER = new Set(['<', '<=', '>', '>=']);
const EQUAL = new Set(['==', '!=']);

/** Types `node` within the subset, or throws the folder rules' sentence at its position. */
function typeOf(node, src, info, depth) {
  if (++info.nodes > MAX_NODES) throw new RuleError(node.start, 'a condition has at most 64 parts');
  if (depth > MAX_DEPTH) throw new RuleError(node.start, 'a condition nests at most 16 levels');
  const text = src.slice(node.start, node.end);
  const t = (n) => typeOf(n, src, info, depth + 1);
  switch (node.op) {
    case 'value': {
      const v = node.args;
      if (typeof v === 'boolean') return 'bool';
      if (typeof v === 'bigint') { if (!/^-?\d+$/.test(text)) throw new RuleError(node.start, `unexpected character ${text[text.search(/[^-\d]/)] ?? text}`); return 'int'; }
      if (typeof v === 'string') { checkString(text, node.start); return 'string'; }
      throw new RuleError(node.start, `expected a value, found ${text}`);
    }
    case '-_':
      if (node.args.op === 'value' && typeof node.args.args === 'bigint') return t(node.args);
      throw new RuleError(node.start, 'unexpected character -');
    case 'id':
      if (node.args in LANE) { info.ids.add(node.args); return LANE[node.args]; }
      throw new RuleError(node.start, `${node.args} is not a variable; there are ${VAR_LIST}`);
    case '.': {
      const [target, field] = node.args;
      if (target.op === 'id' && target.args === 'count' && COUNT_KEYS.includes(field)) { info.ids.add('count'); return 'int'; }
      throw new RuleError(node.start, target.op === 'id' && target.args === 'count' ? `.${field} is not a field here; count has ${COUNT_KEYS.join(', ')}` : `.${field} is not a field here`);
    }
    case 'list': {
      const kinds = new Set();
      for (const x of node.args) {
        const lit = x.op === 'value' || (x.op === '-_' && x.args.op === 'value');
        const k = lit ? t(x) : null;
        if (k !== 'string' && k !== 'int') throw new RuleError(x.start, 'a list holds string or number literals, as in ["owner", "admin"]');
        kinds.add(k);
      }
      if (kinds.size > 1) throw new RuleError(node.start, 'a list holds strings or numbers, not both');
      return `list<${[...kinds][0] ?? 'string'}>`;
    }
    case '&&': case '||': {
      const [a, b] = node.args.map(t);
      if (a !== 'bool' || b !== 'bool') throw new RuleError(node.start, `${node.op} joins two conditions, not a ${KIND(a)} and a ${KIND(b)}`);
      return 'bool';
    }
    case '!_': {
      const a = t(node.args);
      if (a !== 'bool') throw new RuleError(node.start, `! takes a condition, not a ${a}`);
      return 'bool';
    }
    case 'in': {
      const [a, b] = node.args.map(t);
      if (b !== `list<${a}>`) throw new RuleError(node.start, `in looks for a value in a list of its kind, not a ${a} in a ${b}`);
      return 'bool';
    }
    case 'rcall': {
      const [name, receiver, args] = node.args;
      if (!METHODS.includes(name)) throw new RuleError(node.start, `.${name}() is not a method here; there are matches, startsWith, endsWith, contains and size`);
      const r = t(receiver);
      if (r !== 'string') throw new RuleError(node.start, `.${name}() is a method of strings, not of a ${r}`);
      if (name === 'size') { if (args.length) throw new RuleError(node.start, '.size() takes no argument'); return 'int'; }
      if (args.length !== 1) throw new RuleError(node.start, `.${name}() takes one argument`);
      if (name === 'matches') {
        if (args[0].op !== 'value' || typeof args[0].args !== 'string') throw new RuleError(args[0].start, '.matches() takes a regular expression written out as a string');
        t(args[0]);
        info.regex.set(args[0].args, regex(args[0].args, args[0].start));
        return 'bool';
      }
      const a = t(args[0]);
      if (a !== 'string') throw new RuleError(args[0].start, `.${name}() takes a string, not a ${a}`);
      return 'bool';
    }
    case 'call':
      throw new RuleError(node.start, `${node.args[0]}() is not a function here; methods are written after a value, as in title.size()`);
    default: {
      if (EQUAL.has(node.op) || ORDER.has(node.op)) {
        const [a, b] = node.args.map(t);
        if (EQUAL.has(node.op) && a !== b) throw new RuleError(node.start, `${node.op} compares two values of one kind, not a ${a} and a ${b}`);
        if (ORDER.has(node.op) && (a !== 'int' || b !== 'int')) throw new RuleError(node.start, `${node.op} compares two numbers, not a ${a} and a ${b}`);
        return 'bool';
      }
      const op = { '?:': '?', '[]': '[', '[?]': '[', '.?': '?', map: '{' }[node.op] ?? node.op;
      throw new RuleError(node.start, `unexpected character ${op}`);
    }
  }
}

function checkString(text, at) {
  if (/^[bB]|^[rR]?("""|''')/.test(text)) throw new RuleError(at, `unexpected character ${text[0]}`);
  if (/^[rR]/.test(text)) return;
  const bad = /\\([^\\"'ntr])/.exec(text);
  if (bad) throw new RuleError(at + bad.index, `unknown escape \\${bad[1]} in a string; for a regular expression write a raw string, r"..."`);
}

/** The folder rules' regular expressions (what PostgreSQL and RE2 read alike), as a JS RegExp. */
function regex(source, at) {
  if (source.length > 256) throw new RuleError(at, 'a regular expression is at most 256 characters');
  let body = source;
  let flags = '';
  if (body.startsWith('(?i)')) { body = body.slice(4); flags = 'i'; }
  if (/^[*+?{]/.test(body)) throw new RuleError(at, 'a regular expression cannot start with a repetition');
  if (/(^|[^\\])(\\\\)*\\$/.test(body)) throw new RuleError(at, 'a regular expression cannot end with \\');
  let product = 1;
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (c === '\\') {
      const e = body[++i];
      if (/[1-9bBpPkX]/.test(e)) throw new RuleError(at, `regular expressions here do not have \\${e} (no back-references, word boundaries or Unicode classes)`);
      continue;
    }
    if (c === '[' && body[i + 1] === ':') throw new RuleError(at, 'regular expressions here do not have [:classes:]; write the characters, as in [A-Za-z]');
    if (c === '(' && body[i + 1] === '?' && body[i + 2] !== ':') throw new RuleError(at, 'regular expressions here have plain groups and (?:...) only (no look-around or named groups); (?i) goes at the very start');
    if (c === '{') {
      const m = /^\{(\d+)(,(\d*))?\}/.exec(body.slice(i));
      if (!m) throw new RuleError(at, 'write a literal { as \\{ in a regular expression');
      const lo = Number(m[1]); const hi = m[2] ? (m[3] === '' ? lo : Number(m[3])) : lo;
      if (hi > 64 || lo > hi) throw new RuleError(at, 'a counted repetition {m,n} goes up to 64, with m <= n');
      product *= Math.max(hi, 1);
      if (product > 1000) throw new RuleError(at, 'the counted repetitions of one regular expression multiply to at most 1000');
    }
  }
  const ascii = body.replace(/\\s/g, '[\\t\\n\\v\\f\\r ]').replace(/\\S/g, '[^\\t\\n\\v\\f\\r ]');
  try { return new RegExp(ascii, flags); } catch (e) { throw new RuleError(at, `not a regular expression: ${e.message}`); }
}

const UNKNOWN = Symbol('unknown');
function run(node, vars, info) {
  const r = (n) => run(n, vars, info);
  switch (node.op) {
    case 'value': return typeof node.args === 'bigint' ? Number(node.args) : node.args;
    case '-_': return -r(node.args);
    case 'id': return vars[node.args];
    case '.': return vars.count[node.args[1]];
    case 'list': return node.args.map(r);
    case '&&': return r(node.args[0]) && r(node.args[1]);
    case '||': return r(node.args[0]) || r(node.args[1]);
    case '!_': return !r(node.args);
    case 'in': { const v = r(node.args[0]); return r(node.args[1]).includes(v); }
    case '==': return r(node.args[0]) === r(node.args[1]);
    case '!=': return r(node.args[0]) !== r(node.args[1]);
    case '<': return r(node.args[0]) < r(node.args[1]);
    case '<=': return r(node.args[0]) <= r(node.args[1]);
    case '>': return r(node.args[0]) > r(node.args[1]);
    case '>=': return r(node.args[0]) >= r(node.args[1]);
    case 'rcall': {
      const [name, receiver, args] = node.args;
      const s = r(receiver).slice(0, 500); // a short string: a backtracking regular expression cannot stall a tick
      if (name === 'size') return [...s].length;
      if (name === 'matches') return info.regex.get(args[0].args).test(s);
      const a = r(args[0]);
      return name === 'startsWith' ? s.startsWith(a) : name === 'endsWith' ? s.endsWith(a) : s.includes(a);
    }
    default: throw new Error(`unexpected ${node.op}`);
  }
}

/**
 * One condition. `test(vars)` → true / false, or UNKNOWN when it reads a value the host could not give for this lane:
 * then the statement does not apply at all — neither `if` nor `unless` acts on it.
 */
function condition(src, negate, at) {
  let parsed;
  try { parsed = parse(src); } catch (e) {
    const where = e.node?.start ?? e.range?.start ?? 0;
    const said = String(e.message).split('\n')[0];
    const m = /^Unexpected character: (.*)$/.exec(said);
    const esc = /^Invalid escape sequence: \\(.*)$/i.exec(said);
    throw new RuleError(at + where, m ? `unexpected character ${m[1]}`
      : esc ? `unknown escape \\${esc[1]} in a string; for a regular expression write a raw string, r"..."`
        : /Unexpected token: EOF/.test(said) ? 'the rules end where a value was expected' : said.replace(/^./, (c) => c.toLowerCase()));
  }
  const info = { nodes: 0, ids: new Set(), regex: new Map() };
  let type;
  try { type = typeOf(parsed.ast, src, info, 0); } catch (e) { if (e instanceof RuleError) e.at += at; throw e; }
  if (type !== 'bool') throw new RuleError(at, `a condition is true or false; this one is a ${type}`);
  const ids = [...info.ids];
  const test = (vars) => (ids.some((id) => vars[id] === undefined) ? UNKNOWN : run(parsed.ast, vars, info) !== negate);
  return { test, lane: ids.some((id) => id in LANE) };
}
const holds = (c, vars) => c.test(vars) === true;

// ---- the text ----

const UNIT = { s: 1e3, m: 60e3, h: 3600e3, d: 86400e3 };
function duration(text, at) {
  const m = /^(\d+)([smhd])$/.exec(text ?? '');
  if (!m) throw new RuleError(at, 'a duration is written as 30s, 10m, 2h or 1d');
  return Number(m[1]) * UNIT[m[2]];
}

/** Where the word `word` stands outside strings, from `from`; -1 when it does not. */
function wordAt(text, words, from) {
  let quote = null;
  for (let i = from; i < text.length; i++) {
    const c = text[i];
    if (quote) { if (c === '\\') i++; else if (c === quote) quote = null; continue; }
    if (c === '"' || c === "'") { quote = c; continue; }
    for (const w of words) {
      if (text.startsWith(w, i) && /\s/.test(text[i - 1] ?? ' ') && /\s/.test(text[i + w.length] ?? '')) return { i, w };
    }
  }
  return null;
}

/** The message after `:` at the end, outside strings. */
function messageOf(text, at) {
  const m = /:\s*("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')\s*$/.exec(text);
  if (!m) return { cond: text, message: null };
  const message = m[1].slice(1, -1).replace(/\\(.)/g, '$1');
  if ([...message].length > 200) throw new RuleError(at + m.index, 'after : comes the message people see, a string of at most 200 characters');
  return { cond: text.slice(0, m.index), message };
}

/** The whole text: board settings, rules, and every line it could not read as `line N, column M: sentence`. */
export function parseConfig(text) {
  const cfg = { columns: ['title', 'machine', 'state_label', 'idle_minutes', 'pending'], group: null, where: null, hide: null, every: 120e3, rules: [], errors: [] };
  const names = new Map();
  text.split('\n').forEach((raw, n) => {
    const body = raw.replace(/\s+$/, '');
    const start = body.length - body.trimStart().length;
    if (!body.trim() || body.trimStart().startsWith('#')) return;
    const word = /^\S+/.exec(body.slice(start))[0];
    const after = start + word.length;
    const rest = body.slice(after).trim();
    try {
      if (word === 'columns') {
        const bad = rest.split(/\s+/).find((c) => !(c in LANE));
        if (bad) throw new RuleError(body.indexOf(bad, after), `${bad} is not a variable; there are ${Object.keys(LANE).join(', ')}`);
        cfg.columns = rest.split(/\s+/).filter(Boolean);
      } else if (word === 'group') {
        if (rest && !(rest in LANE)) throw new RuleError(body.indexOf(rest, after), `${rest} is not a variable; there are ${Object.keys(LANE).join(', ')}`);
        cfg.group = rest || null;
      } else if (word === 'every') {
        cfg.every = Math.max(duration(rest, body.indexOf(rest, after)), 30e3);
      } else if (word === 'where') {
        cfg.where = condition(rest, false, body.indexOf(rest, after));
      } else if (word === 'hide') {
        const m = /^\s+(if|unless)\s+/.exec(body.slice(after));
        if (!m) throw new RuleError(after, 'expected a statement: hide if <condition> | hide unless <condition>');
        cfg.hide = condition(body.slice(after + m[0].length), m[1] === 'unless', after + m[0].length);
      } else if (word === 'wake') {
        const found = wordAt(body, ['if', 'unless'], after);
        if (!found) throw new RuleError(after, 'expected a statement: wake [after 10m] [every 30m] [max 3] [where <condition>] if|unless <condition> [: "message"]');
        const opts = { after: 0, every: 30 * 60e3, max: 3, where: null };
        const head = body.slice(after, found.i);
        const scope = wordAt(head, ['where'], 0);
        const optText = scope ? head.slice(0, scope.i) : head;
        for (const o of optText.matchAll(/(\S+)(?:\s+(\S+))?/g)) {
          const col = after + o.index;
          if (o[1] === 'max') { if (!/^[1-9]\d*$/.test(o[2] ?? '')) throw new RuleError(col, 'max takes a count, as in max 3'); opts.max = Number(o[2]); }
          else if (o[1] === 'after' || o[1] === 'every') opts[o[1]] = duration(o[2], col);
          else throw new RuleError(col, `expected after, every, max, where, if or unless, found ${o[1]}`);
        }
        if (scope) opts.where = condition(head.slice(scope.i + 5), false, after + scope.i + 5);
        const condAt = found.i + found.w.length;
        const { cond, message } = messageOf(body.slice(condAt), condAt);
        const c = condition(cond, found.w === 'unless', condAt);
        const name = message ?? body.trim();
        if (names.has(name)) throw new RuleError(start, `two rules say "${name}" (line ${names.get(name)}); give each its own message`);
        names.set(name, n + 1);
        cfg.rules.push({ name, line: body.trim(), ...opts, cond: c, lane: c.lane });
      } else {
        throw new RuleError(start, `a line starts with wake, where, hide, columns, group or every, not ${word}`);
      }
    } catch (e) {
      if (!(e instanceof RuleError)) throw e;
      cfg.errors.push(`line ${n + 1}, column ${e.at + 1}: ${e.message}`);
    }
  });
  return cfg;
}

// ---- watching ----

export function fmtMinutes(v, locale = 'zh-CN') {
  if (v === undefined || v === null) return '—';
  if (!isChinese(locale)) {
    if (v <= 0) return 'Less than a minute';
    if (v < 60) return `${v} min`;
    if (v >= 1440) return Math.floor(v / 1440) + (v < 2880 ? ' day' : ' days');
    return `${Math.floor(v / 60)} hr${v % 60 ? ` ${v % 60} min` : ''}`;
  }
  if (v <= 0) return '不到 1 分钟';
  if (v < 60) return `${v} 分钟`;
  if (v >= 1440) return `${Math.floor(v / 1440)} 天`;
  return `${Math.floor(v / 60)} 小时${v % 60 ? ` ${v % 60} 分钟` : ''}`;
}

/** Every lane, as `{ row, v }`. */
export function lanesOf(report, now) {
  return report.agents.map((row) => ({ row, v: laneVars(row, report.agents, now) }));
}

/** The lanes a scope (a `where`) picks, with their counts. A lane the scope cannot judge is not picked. */
export function scoped(lanes, where, unreached) {
  const fleetAll = { count: counts(lanes.map((l) => l.v), unreached) };
  const picked = where ? lanes.filter((l) => holds(where, { ...fleetAll, ...l.v })) : lanes;
  return { picked, fleet: { count: counts(picked.map((l) => l.v), unreached) } };
}

/**
 * One tick. Per rule, `state` keeps since when it has held, the incident (its lanes and their states) and how often it
 * was sent for that incident; a rule that stops holding is forgotten.
 */
export function evaluate(cfg, report, state, now) {
  const lanes = lanesOf(report, now);
  const next = {};
  const fire = [];
  for (const rule of cfg.rules) {
    let hits;
    try {
      const { picked, fleet } = scoped(lanes, rule.where, report.unreached.length);
      hits = rule.lane ? picked.filter((l) => holds(rule.cond, { ...fleet, ...l.v })) : holds(rule.cond, fleet) ? [null] : [];
      if (!rule.lane && hits.length) hits = [{ fleet, picked }];
    } catch (e) { fire.push({ rule, error: e.message }); continue; }
    if (!hits.length) continue;
    const key = rule.lane
      ? hits.map((h) => `${h.row.agentId}/${h.v.state}/${h.v.detail}/${h.v.failure}`).sort().join(',')
      : `fleet/${report.unreached.map((u) => u.deviceId ?? 'list').sort().join(',')}`;
    const was = state[rule.name];
    const s = was && was.key === key ? { ...was } : { since: was?.since ?? now, key, sent: 0, lastAt: 0 };
    next[rule.name] = s;
    if (now - s.since < rule.after || s.sent >= rule.max || (s.sent && now - s.lastAt < rule.every)) continue;
    fire.push({ rule, hits, nth: s.sent + 1 });
  }
  return { fire, state: next };
}

/** After a send got through: count it against its incident. */
export function markSent(state, item, now) {
  const s = state[item.rule.name];
  if (s) { s.sent += 1; s.lastAt = now; }
}

export function describe(item, report, now) {
  const { rule } = item;
  if (item.error) return `大汗：规则「${rule.name}」算不了：${item.error}\n规则：${rule.line}`;
  const out = [`大汗：「${rule.name}」（${new Date(now).toISOString().slice(11, 16)}Z，本次第 ${item.nth}/${rule.max} 次提醒）`, `规则：${rule.line}`];
  if (rule.lane) {
    out.push(`${item.hits.length} 条车道：`);
    for (const { row, v } of item.hits.slice(0, 20)) {
      out.push(`- ${v.title || '(无标题)'} · ${v.machine} · ${v.state_label}${v.failure ? ` · engine ${v.failure}: ${row.failure?.message ?? ''}` : ''} · 距上次动静 ${fmtMinutes(v.idle_minutes)}${v.pending ? ` · 待批 ${v.pending}` : ''}${v.parent ? ` · 父 ${v.parent}` : ''} · ${row.sessionId ? `session:${row.sessionId}` : row.agentId}`);
    }
    if (item.hits.length > 20) out.push(`……还有 ${item.hits.length - 20} 条`);
  } else {
    const { fleet } = item.hits[0];
    out.push(`计数：${Object.entries(fleet.count).filter(([, n]) => n > 0).map(([k, n]) => `${k} ${n}`).join(' · ') || '全是 0'}`);
    for (const u of report.unreached) out.push(`- 读不到：${u.label ?? u.deviceId ?? '远端列表'} · ${u.detail ?? ''}`);
  }
  return out.join('\n');
}
