import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layout, WIDTH } from '../src/graph.js';

test('every agent sits once on one ring and each watch is one curve between its two agents', () => {
  const ids = ['lead', 'review', 'tick', 'poem', 'list'];
  const edges = [{ from: 'tick', to: 'lead' }, { from: 'poem', to: 'lead' }, { from: 'list', to: 'lead' },
    { from: 'lead', to: 'review' }, { from: 'tick', to: 'review' }];
  const { nodes, paths, cx, cy, R, width } = layout(ids, edges);
  assert.deepEqual(nodes.map((p) => p.id), ids, 'one node per agent, none repeated');
  for (const p of nodes) assert.ok(Math.abs(Math.hypot(p.x - cx, p.y - cy) - R) < 1e-6);
  assert.equal(nodes[0].x, cx, 'the first agent at the top');
  assert.ok(nodes.find((p) => p.id === 'lead').r > nodes.find((p) => p.id === 'poem').r, 'busier agents are bigger');
  assert.equal(paths.length, edges.length);
  assert.match(paths[0].d, /^M[\d.]+,[\d.]+ Q[\d.]+,[\d.]+ [\d.]+,[\d.]+$/);
  assert.equal(width, WIDTH);
});

test('the ring stops growing: forty agents fit the same width', () => {
  const ids = Array.from({ length: 40 }, (_, i) => 'a' + i);
  const { width, height, R } = layout(ids, ids.slice(1).map((id) => ({ from: id, to: 'a0' })));
  assert.equal(width, WIDTH);
  assert.ok(R <= 180 && height <= 480);
});
