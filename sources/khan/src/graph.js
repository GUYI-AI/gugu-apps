// The watch graph as a ring: every agent once on a circle, each watch a curve pulled through the middle (edge
// bundling), so the picture keeps one size however many watches there are; more agents only pack the ring tighter.
// Pure layout, no DOM: main.js draws it.

export const WIDTH = 520;
const BUNDLE = 0.2; // how close a curve passes to the centre: 0 through it, 1 straight across
const BEND = 0.12; // sideways lean, as a share of the curve's length

/** ids in ring order, edges [{ from, to }] (from = watched, to = receiver). */
export function layout(ids, edges) {
  const n = ids.length;
  const R = Math.min(180, Math.max(130, n * 14));
  const height = Math.round(2 * R + 120); // room for the labels above the top agent and below the bottom one
  const cx = WIDTH / 2, cy = height / 2;
  const degree = new Map(ids.map((id) => [id, 0]));
  for (const e of edges) { degree.set(e.from, degree.get(e.from) + 1); degree.set(e.to, degree.get(e.to) + 1); }
  const nodes = ids.map((id, i) => {
    const a = -Math.PI / 2 + (2 * Math.PI * i) / n;
    const cos = Math.cos(a), sin = Math.sin(a);
    const r = Math.round(Math.min(14 + 2.5 * Math.sqrt(degree.get(id)), 22) * 10) / 10;
    const x = cx + R * cos, y = cy + R * sin;
    // Near the top or bottom a label goes above or below its node; elsewhere out to the side, level with it.
    if (Math.abs(cos) < 0.35) {
      const top = sin < 0;
      return { id, r, x, y, label: { x, y: top ? y - r - 24 : y + r + 18, anchor: 'middle', room: 130 } };
    }
    const left = cos < 0;
    const lx = left ? x - r - 10 : x + r + 10;
    return { id, r, x, y, label: { x: lx, y: y - 2, anchor: left ? 'end' : 'start', room: left ? lx - 10 : WIDTH - lx - 10 } };
  });
  const at = new Map(nodes.map((p) => [p.id, p]));
  const paths = edges.map((e) => {
    const s = at.get(e.from), t = at.get(e.to);
    // Pulled toward the centre, then nudged to the left of travel so A→B and B→A never lie on one line.
    const len = Math.hypot(t.x - s.x, t.y - s.y) || 1;
    const qx = cx + ((s.x + t.x) / 2 - cx) * BUNDLE + ((t.y - s.y) / len) * len * BEND;
    const qy = cy + ((s.y + t.y) / 2 - cy) * BUNDLE - ((t.x - s.x) / len) * len * BEND;
    // Start and end on the node's edge, aimed at the control point.
    const trim = (p, toward) => { const dx = toward.x - p.x, dy = toward.y - p.y, d = Math.hypot(dx, dy) || 1; return { x: p.x + (dx / d) * (p.r + 3), y: p.y + (dy / d) * (p.r + 3) }; };
    const a = trim(s, { x: qx, y: qy }), b = trim(t, { x: qx, y: qy });
    const f = (v) => v.toFixed(1);
    return { ...e, x1: a.x, y1: a.y, x2: b.x, y2: b.y, d: `M${f(a.x)},${f(a.y)} Q${f(qx)},${f(qy)} ${f(b.x)},${f(b.y)}` };
  });
  return { nodes, paths, width: WIDTH, height, cx, cy, R };
}
