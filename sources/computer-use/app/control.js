import { startPageContext } from './page-context.js';

const gugu = window.gugu;
const $ = selector => document.querySelector(selector);
const ui = { bar: $('.bar'), identity: $('.identity'), agent: $('.agent'), task: $('.task'), button: $('button:not(.agent)'), label: $('.button-label'), stop: $('.stop-icon'), resume: $('.resume-icon') };
const mask = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 236 44"><path d="M0 44C6 44 10 40 10 33V17C10 7 18 2 30 2H116C128 2 138 5 147 9C153 12 160 12 169 12H203C217 12 226 19 226 30V33C226 41 229 44 236 44Z"/></svg>';
document.documentElement.style.setProperty('--control-mask', `url("data:image/svg+xml,${encodeURIComponent(mask)}")`);
/** How long a press may go unanswered before the bar says it did not work. */
const UNANSWERED_MS = 3000;
let shown, opens, last;
/** The press being answered, or that failed: kept while the bar is drawn again with the state it was pressed in. */
let press;

function render(context) {
  last = context;
  const view = context.surface?.data;
  if (!view || !Number.isSafeInteger(view.generation)) { ui.bar.hidden = true; shown = opens = undefined; return; }
  const zh = String(context.locale).startsWith('zh');
  const agent = view.callerName?.trim() || (zh ? '助理' : 'Agent');
  const task = view.taskTitle?.trim() === agent ? '' : view.taskTitle?.trim() || '';
  const paused = view.state === 'paused';
  const action = paused ? 'resume' : 'stop';
  if (press && (press.generation !== view.generation || press.action !== action)) { clearTimeout(press.timer); press = undefined; }
  const button = press && !press.failed ? zh ? paused ? '正在继续' : '正在停止' : paused ? 'Continuing' : 'Stopping'
    : zh ? paused ? '继续' : '停止' : paused ? 'Continue' : 'Stop';
  const failure = press?.failed ? zh ? paused ? '没能继续，请再按' : '没停下来，请再按' : paused ? 'Not continued' : 'Not stopped' : '';
  const title = failure || task;
  const description = failure || (zh ? `${agent}${task ? ' ' + task : ''}${paused ? ' 已暂停' : ' 正在操作'}`
    : `${agent}${task ? ' ' + task : ''}${paused ? ' is paused' : ' is operating'}`);
  document.documentElement.lang = zh ? 'zh-CN' : 'en';
  document.body.dataset.attachment = view.attachment || 'above';
  ui.bar.hidden = false; ui.bar.dataset.state = view.state; ui.bar.setAttribute('aria-label', description);
  ui.identity.dataset.task = String(Boolean(title)); ui.identity.title = description;
  ui.agent.textContent = agent; ui.agent.title = agent;
  ui.task.hidden = !title; ui.task.textContent = title; ui.task.title = title;
  ui.label.textContent = button; ui.button.setAttribute('aria-label', `${button} ${agent}`);
  ui.button.disabled = Boolean(press && !press.failed);
  ui.stop.hidden = paused; ui.resume.hidden = !paused;
  ui.agent.disabled = !view.sessionId;
  ui.agent.setAttribute('aria-label', zh ? `打开 ${agent}` : `Open ${agent}`);
  shown = { generation: view.generation, action };
  opens = view.sessionId ? { sessionId: view.sessionId, agentId: view.agentId } : undefined;
}
ui.button.addEventListener('click', async () => {
  if (!shown || press && !press.failed) return;
  const mine = press = { ...shown, failed: false };
  const failed = () => { if (press === mine) { clearTimeout(mine.timer); mine.failed = true; render(last); } };
  mine.timer = setTimeout(failed, UNANSWERED_MS);
  // The press shows before anything answers; the program's new state, drawn by render, ends it.
  render(last);
  try { await gugu.surfaces.post(shown); }
  catch { failed(); }
});
// The name opens where this agent works: its session, or its private chat when that session is not here (API 66).
ui.agent.addEventListener('click', async () => {
  if (!opens) return;
  try { await gugu.showSession(opens.sessionId, opens.agentId ? { orChatWith: opens.agentId } : undefined); }
  catch (error) { ui.bar.setAttribute('aria-label', String(error)); }
});
void startPageContext({ read: () => gugu.getContext(), subscribe: receive => gugu.onContextChanged(receive),
  accept: render, reject: () => { ui.bar.hidden = true; } });
