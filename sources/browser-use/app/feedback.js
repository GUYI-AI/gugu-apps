import { MotionPlayer } from './cursor.js';
const gugu = window.gugu, canvas = document.getElementById('cursor'), caption = document.getElementById('caption');
let player, clicked = '', current, version = 0, revision;
function render(context) {
  current = context.surface?.data;
  if (current?.revision !== revision) { player?.destroy(); player = null; clicked = ''; revision = current?.revision; }
  caption.hidden = !current?.action;
  caption.textContent = current?.action?.label ?? '';
  if (!current?.cursor) { canvas.style.visibility = 'hidden'; return; }
  player ??= new MotionPlayer(canvas);
  player.place({ x: current.cursor.x, y: current.cursor.y }); canvas.style.visibility = 'visible';
  if (current.cursor.click && clicked !== current.cursor.click) { clicked = current.cursor.click; player.click(); }
}
function showUnavailable(locale = navigator.language) {
  caption.textContent = locale.toLowerCase().startsWith('zh') ? '无法显示浏览器操作反馈' : 'Could not show browser activity';
  caption.hidden = false;
  canvas.style.visibility = 'hidden';
}
function renderContext(context) {
  try {
    render(context);
  } catch {
    player?.destroy(); player = null; clicked = '';
    showUnavailable(context.locale);
  }
}
gugu.onContextChanged(context => { version++; renderContext(context); });
const started = version;
void gugu.getContext().then(context => { if (started === version) renderContext(context); }, () => {
  if (started === version) showUnavailable();
});
