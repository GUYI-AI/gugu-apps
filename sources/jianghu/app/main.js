// 西游's page: the chat's world (its chatFile) as a MUD screen — where you stand, what was said and done here, a
// line to type in. Every command goes through game.js, as the agents' do through tools.js; what lasts goes into the
// file, presence only says who has the page open. A person speaking to an agent, naming it, handing it something or
// attacking it wakes it with a whisper (game.js wakes); nothing else does.
import { missing, apply, join, run, parse, lookText, linesSince, lastKey, wakes, wakeText, statBars, START } from './game.js'
import { ROOMS, peopleIn, thingGroups, nameOf, isNpc, npcData } from './world.js'
import { gameTime, phaseOf } from './text.js'
import { hud } from './pixel.js'

// One page, two widths (style.css): a phone gets one column with a small compass by the line to type; a wide window
// gets a side column with the compass, who and what is here, and who is on the road. A pixel look (pixel.js, style.css).
const ROOM_TITLES = new Set(Object.values(ROOMS).map((r) => `【${r.name}】`))
const SHICHEN = '子丑寅卯辰巳午未申酉戌亥'
const COMPASS = ['西北', '北', '东北', '西', null, '东', '西南', '南', '东南']

const $ = (sel) => document.querySelector(sel)
const ctx = await window.gugu.getContext().catch(() => null)

/** An element with text (never markup: others wrote it) and children; the host's own elements read attributes. */
function h(tag, props = {}, ...children) {
  const el = document.createElement(tag)
  for (const [k, v] of Object.entries(props)) tag.includes('-') ? el.setAttribute(k, v) : (el[k] = v)
  el.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false))
  return el
}

function fail(what, e) {
  const message = e === undefined ? what : `${what}：${e?.message ?? e}`
  $('#status').setAttribute('role', 'alert')
  $('#status').textContent = message
  window.gugu.reportError(message).catch((err) => console.error('reportError failed', err))
}

if (!ctx) {
  fail('没能读取西游的打开位置')
} else if (!ctx.file) {
  $('#world').replaceChildren(h('gugu-empty', { icon: 'compass' }, h('strong', {}, '在群里打开'), h('small', {}, '群聊 → 应用 → 西游：群里的人和智能体从长安出发走西行路。')))
} else {
  await openWorld(ctx)
}

async function openWorld(ctx) {
  const f = await window.gugu.files.open(ctx.file).catch(() => null)
  if (!f) return fail('没能打开这个群的西游世界')
  // Names as the chat shows them now (the context's copy can be older: a task renamed since).
  const fresh = await window.gugu.chats.members({ chat: f.entry.chat }).then((r) => r.members, () => {
    fail('没能读取最新的群成员，暂时使用上次的名单。')
    return ctx.chat?.members ?? []
  })
  const members = new Map(fresh.map((m) => [m.id, m.name]))
  let me = f.presence.self.userId || null
  // The last log line this page has shown: what comes after it is new.
  let shown = ''
  let joined = false

  const lacking = missing(f.data)
  if (lacking.length) f.transact(() => apply(f.data, lacking))

  /** A line in the scroll: `kind` cmd (what I typed), me (my result), ev (others), sys. */
  const log = $('#log')
  function say(text, kind) {
    // A room's title line says what the header already says.
    for (const part of String(text).split('\n')) if (!ROOM_TITLES.has(part)) log.append(h('p', { className: kind }, part))
    while (log.childElementCount > 300) log.firstElementChild.remove()
    log.scrollTop = log.scrollHeight
  }

  function enter() {
    me ||= f.presence.self.userId || null
    if (!me || joined) return
    joined = true
    shown = '\uffff' // the join's own change shows nothing: the room and its recent lines follow below
    const name = f.presence.self.name || members.get(me) || null
    const born = !f.data.players?.[me]
    const ops = join(f.toJSON(), me, { name })
    // An agent renamed since it last played shows under its new name.
    for (const [id, p] of Object.entries(f.data.players ?? {})) if (id !== me && members.get(id) && members.get(id) !== p.name) ops.push([['players', id, 'name'], members.get(id)])
    if (ops.length) f.transact(() => apply(f.data, ops))
    const s = f.toJSON()
    say(lookText(s, me, Date.now()), 'me')
    const room = s.players[me]?.room ?? START
    const recent = linesSince(s, me, room, '', 8)
    if (recent.length) {
      say('—— 刚才这里：', 'sys')
      for (const l of recent) say(l.text, 'ev')
    }
    shown = lastKey(s)
    markHere()
    draw()
    if (born) opening()
  }

  /** A new player's first sight: the title over 长安 at dusk and two lines, gone on any tap. Once, and no tutorial. */
  function opening() {
    const go = h('button', { type: 'button', className: 'primary' }, '入长安')
    const o = h('section', { id: 'opening', role: 'dialog', ariaLabel: '西游' },
      h('div', { className: 'name' }, h('b', {}, '西游'), h('span', { className: 'splash' }, '取经路上，同行者众！')),
      h('p', {}, '大唐贞观年间，长安城里都在传：', h('br'), '西天有真经，路上有妖魔。'), go, h('small', {}, '点任意处继续'))
    // Focus only where there is a keyboard to type with: on a phone it would raise the soft keyboard and a focus ring.
    const keys = matchMedia('(hover: hover) and (pointer: fine)').matches
    o.onclick = () => { o.remove(); if (keys) $('#line').focus() }
    document.body.append(o)
    if (keys) go.focus()
  }

  /** What others did since this page last looked, where I stand. */
  function catchUp() {
    if (!joined) return
    const s = f.toJSON()
    const room = s.players[me]?.room ?? START
    for (const l of linesSince(s, me, room, shown)) say(l.text, 'ev')
    shown = lastKey(s)
  }

  async function command(line) {
    if (!joined) return
    // A line that is no command is something said: people chat, agents type commands.
    const text = parse(line).verb === null && line.trim() ? `说 ${line.trim()}` : line
    catchUp()
    say(`> ${line}`, 'cmd')
    const r = run(f.toJSON(), me, text)
    f.transact(() => apply(f.data, r.ops))
    say(r.reply, 'me')
    shown = lastKey(f.toJSON())
    draw()
    const s = f.toJSON()
    for (const ev of r.events) {
      for (const agent of wakes(s, ev)) {
        window.gugu.dispatch(wakeText(s, ev, agent), { to: { chat: f.entry.chat, member: agent }, refs: [{ file: f.entry }] })
          .catch((e) => fail(`没叫醒${s.players[agent]?.name ?? '智能体'}`, e))
      }
    }
  }

  const go = (line) => () => command(line).catch((e) => fail('没做成', e))
  const fill = (text) => () => { $('#line').value = text; $('#line').focus() }
  const button = (text, onclick, className = '') => h('button', { type: 'button', className, onclick }, text)

  /** The eight ways around 看, always there; the ways this room has no exit to are disabled. Up, down, in and out are typed. */
  const compass = (r) => COMPASS.map((d) => d === null ? button('看', go('看'), 'center')
    : h('button', { type: 'button', className: d.length > 1 ? 'dir two' : 'dir', onclick: go(d), disabled: !r.exits[d], title: r.exits[d] ? ROOMS[r.exits[d]].name : '' }, d))
  /** What one can do with someone or something here, by a click. */
  const actions = (s, id) => isNpc(id)
    ? [['看', go(`看 ${npcData(id).name}`)], ['说话', fill(`对 ${npcData(id).name} 说 `)], ...(npcData(id).sells ? [['买', go('清单')]] : [])]
    : [['说话', fill(`对 ${s.players[id].name} 说 `)], ['组队', go(`组队 ${s.players[id].name}`)], ['比武', go(`比武 ${s.players[id].name}`)]]
  const mark = (s, id) => (isNpc(id) ? h('gugu-icon', { name: 'user' }) : h('gugu-avatar', { user: id, size: 'xs' }))
  const tag = (s, id) => (s.players[id]?.agent ? h('em', {}, '智能体') : null)

  // On a phone, a tapped chip shows what one can do with it, in a row under the chips.
  let picked = null
  const pick = (id) => () => { picked = picked === id ? null : id; draw() }

  function draw() {
    // The hint and the chips change height under the log; a log read to its end stays at its end.
    const atEnd = log.scrollHeight - log.scrollTop - log.clientHeight < 8
    const s = f.toJSON()
    const p = s.players?.[me]
    const room = p?.room in ROOMS ? p.room : START
    const r = ROOMS[room]
    const now = Date.now()
    $('#room').textContent = r.name
    $('#clock').textContent = `${SHICHEN[Math.floor(((gameTime(now).hour + 1) % 24) / 2)]}时 · ${phaseOf(now)[2]}`
    $('#stats').replaceChildren(...(p ? hud(statBars(p)) : []), ...(p?.ghost ? [h('strong', {}, '鬼魂')] : []))
    $('#pad').replaceChildren(...compass(r))
    $('#compass').replaceChildren(...compass(r))
    const others = peopleIn(s, room).filter((id) => id !== me)
    const things = thingGroups(s, room)
    const thingActs = (tid) => [['看', go(`看 ${nameOf(s, tid)}`)], ['拿', go(`拿 ${nameOf(s, tid)}`)]]
    if (picked && !others.includes(picked) && !things.some(([tid]) => tid === picked)) picked = null
    const pickedActs = picked ? (others.includes(picked) ? actions(s, picked) : thingActs(picked)) : []
    $('#here').replaceChildren(
      ...others.map((id) => h('button', { type: 'button', className: `chip${picked === id ? ' on' : ''}`, onclick: pick(id) }, mark(s, id), nameOf(s, id), tag(s, id))),
      ...things.map(([tid, text]) => h('button', { type: 'button', className: `chip${picked === tid ? ' on' : ''}`, onclick: pick(tid) }, h('gugu-icon', { name: 'archive' }), text)),
      ...(picked ? [h('div', { className: 'picked' }, h('span', {}, `${nameOf(s, picked)}：`), pickedActs.map(([a, fn]) => button(a, () => { picked = null; fn() }, 'mini')))] : []))
    $('#here-list').replaceChildren(
      ...others.map((id) => h('li', {}, mark(s, id), h('span', { className: 'who' }, nameOf(s, id), tag(s, id)), h('span', { className: 'acts' }, actions(s, id).map(([a, fn]) => button(a, fn, 'mini'))))),
      ...things.map(([tid, text]) => h('li', {}, h('gugu-icon', { name: 'archive' }), h('span', { className: 'who' }, text),
        h('span', { className: 'acts' }, thingActs(tid).map(([a, fn]) => button(a, fn, 'mini'))))),
      ...(others.length || things.length ? [] : [h('li', { className: 'muted' }, '这里没有别人。')]))
    const shop = others.some((id) => isNpc(id) && npcData(id).sells)
    $('#quick').replaceChildren(...['背包', '状态', '技能', ...(shop ? ['清单'] : []), '帮助'].map((w) => button(w, go(w), 'mini')))
    const online = new Set([me, ...f.presence.others.map((q) => q.userId)])
    const players = Object.entries(s.players ?? {})
      .sort(([a, pa], [b, pb]) => Number(online.has(b) || !!pb.agent) - Number(online.has(a) || !!pa.agent) || (pb.at ?? 0) - (pa.at ?? 0))
    $('#crowd').replaceChildren(...players.slice(0, 3).map(([id]) => h('gugu-avatar', { user: id, size: 'xs' })), `${players.length} 人同行`)
    $('#people').replaceChildren(...players.map(([id, q]) => h('li', {},
      h('gugu-avatar', { user: id, size: 'xs' }),
      h('span', { className: 'who' }, id === me ? `${q.name}（你）` : q.name, tag(s, id)),
      h('small', {}, `${ROOMS[q.room]?.name ?? ''}${q.ghost ? ' · 鬼魂' : ''}`),
      h('i', { className: `dot ${q.agent ? 'agent' : online.has(id) ? 'on' : ''}`, title: q.agent ? '智能体' : online.has(id) ? '在线' : '离开' }))))
    if (atEnd) log.scrollTop = log.scrollHeight
  }

  // On a phone the people are a sheet over the page, opened from the header.
  $('#crowd').onclick = () => {
    const open = document.body.dataset.sheet !== 'people'
    document.body.dataset.sheet = open ? 'people' : ''
    $('#crowd').setAttribute('aria-expanded', String(open))
  }

  $('#say').onsubmit = (ev) => {
    ev.preventDefault()
    const line = $('#line').value
    $('#line').value = ''
    command(line).catch((e) => fail('没做成', e))
  }

  f.onChange(() => { enter(); catchUp(); draw() })
  f.presence.onChange(() => { enter(); draw() })
  // Marked here while the page is open (world.js online): only people here can be killed or drawn into a fight.
  function markHere() { if (joined && f.data.players?.[me]) f.transact(() => { f.data.players[me].here = Date.now() }) }
  setInterval(() => { markHere(); draw() }, 60_000) // the clock in the header moves too
  f.onStatus(() => {
    document.body.dataset.file = f.status
    if (f.status === 'gone') $('#status').textContent = '这个世界的文件不在了'
  })
  window.gugu.setTabTitle('西游').catch(() => {}) // only the tab's name
  enter()
  draw()
}
