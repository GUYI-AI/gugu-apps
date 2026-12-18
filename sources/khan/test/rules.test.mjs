import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseConfig, DEFAULT_CONFIG, evaluate, markSent } from '../src/rules.js';

const now = Date.UTC(2026, 11, 5, 12);
const ago = (m) => new Date(now - m * 60e3).toISOString();
const lane = (id, tone, extra = {}) => ({ agentId: `user:${id}`, sessionId: `s-${id}`, title: id, presentation: { tone, label: tone }, updatedAt: ago(1), ...extra });

test('the defaults parse, and each error names line, column and what is wrong', () => {
  assert.deepEqual(parseConfig(DEFAULT_CONFIG).errors, []);
  const { errors } = parseConfig([
    'wake if status = "x" : "a"',
    'wake if title < "a" : "b"',
    'wake if count.runing > 1 : "c"',
    'wake if title.matches(r"(?=x)") : "d"',
    'nonsense',
  ].join('\n'));
  assert.deepEqual(errors.map((e) => e.split(':')[0]), ['line 1, column 16', 'line 2, column 9', 'line 3, column 9', 'line 4, column 23', 'line 5, column 1']);
  assert.match(errors[2], /count has running/);
  assert.match(errors[4], /a line starts with wake or every/);
});

test('board lines from an older rules file are named once each; the rules around them still apply', () => {
  const cfg = parseConfig(['columns title state', 'group machine', 'hide if state == "idle"', 'where machine == "here"', 'every 5m',
    'wake if state == "error" : "报错"'].join('\n'));
  assert.deepEqual(cfg.errors.map((e) => e.split(':')[0]), ['line 1, column 1', 'line 2, column 1', 'line 3, column 1', 'line 4, column 1']);
  assert.ok(cfg.errors.every((e) => /no longer has; delete this line/.test(e)));
  assert.equal(cfg.every, 5 * 60e3);
  assert.deepEqual(cfg.rules.map((r) => r.name), ['报错']);
});

test('a rule fires after its delay, repeats by every, and stops at max', () => {
  const cfg = parseConfig('wake after 2m every 10m max 2 if state == "error" : "报错"');
  const report = { agents: [lane('a', 'error')], unreached: [] };
  let state = {};
  const fired = [];
  for (const m of [0, 1, 2, 5, 12, 30, 60]) {
    const r = evaluate(cfg, report, state, now + m * 60e3);
    state = r.state;
    for (const f of r.fire) { markSent(state, f, now + m * 60e3); fired.push(m); }
  }
  assert.deepEqual(fired, [2, 12]);
});

test('a new set of matching lanes starts the count again; a rule that stops matching is forgotten', () => {
  const cfg = parseConfig('wake max 1 if state == "error" : "报错"');
  let state = {};
  const step = (agents, m) => { const r = evaluate(cfg, { agents, unreached: [] }, state, now + m * 60e3); state = r.state; r.fire.forEach((f) => markSent(state, f, now + m * 60e3)); return r.fire.length; };
  assert.equal(step([lane('a', 'error')], 0), 1);
  assert.equal(step([lane('a', 'error')], 40), 0);
  assert.equal(step([lane('a', 'error'), lane('b', 'error')], 41), 1);
  assert.equal(step([], 42), 0);
  assert.equal(step([lane('a', 'error')], 43), 1);
});

test('counts are by the UI tone; where scopes them; an unreadable value never fires a rule', () => {
  const report = { agents: [
    lane('p', 'running', { title: '总管' }),
    lane('a', 'running', { parentAgentId: 'user:p' }),
    lane('b', 'needs_user', { parentAgentId: 'user:p' }),
  ], unreached: [] };
  const cfg = parseConfig([
    'wake where parent == "总管" if count.running < 2 && count.needs_you == 1 : "少"',
    'wake unless pending == 0 : "待批"',
  ].join('\n'));
  assert.deepEqual(evaluate(cfg, report, {}, now).fire.map((f) => f.rule.name), ['少']);
});
