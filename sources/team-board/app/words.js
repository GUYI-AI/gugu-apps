// Every word the App itself shows or sends, in Chinese and English. What agents write on the board is shown as written.
// Stages are stored as the Chinese words in lib/core.js; `stages` is how each reads.
import { STAGES } from './lib/core.js'

const list = (tasks, open, close, between) => tasks.map((t) => `${open}${t}${close}`).join(between)

const ZH = {
  lang: 'zh-CN', app: '团队看板', openInGroup: '在一个群里打开团队看板', ownBoard: '每个群有自己的一块板', left: '已离开的成员',
  every: '定时催记', everyHelp: '只催手上有“进行中”事情的报告人，催一次就是它跑一轮对话，花它主人的额度。记成“等人”“做完了”或关掉定时才停。',
  intervals: { 0: '关', 30: '每 30 分钟', 60: '每小时', 120: '每 2 小时' },
  off: (asked) => `不会自动唤醒谁；打开后现在会催 ${asked} 位报告人`,
  cost: (asked, turns) => `催 ${asked} 位报告人 · 每天最多 ${turns} 轮对话 · 不会自己停`,
  mention: (name) => `@${name}，`, mentionTitle: (name) => `在输入框里 @${name}`, cite: '引用这一条到聊天',
  never: '还没记过', reporter: '报告人', lost: (hours) => `可能跟丢 · ${hours < 48 ? `${hours} 小时` : `${Math.floor(hours / 24)} 天`}没记`,
  stages: Object.fromEntries(STAGES.map((stage) => [stage, stage])),
  states: { doing: '进行中', wait: '等人', done: '做完了' },
  filters: { all: '全部', mine: '我提的', wait: '等人', doing: '进行中', back: '被打回', done: '做完了' },
  thing: '事情', now: '现在', nothing: '这一类现在没有事情', earlier: '更早做完的', noVersions: '还没有版本记录', oldVersions: '旧版本',
  export: '导出 HTML', exportHelp: '把整块板做成一个网页文件，没装咕咕的人打开就能看。里面有全部事项和经过，发出去前看一眼。',
  exported: (name) => `已存进群文件：${name}`, saveAs: '另存到电脑', forward: '转发', exportedAt: (when) => `导出于 ${when}，之后的变化不在里面`,
  tasks: '任务图', versions: '版本图', legendName: '图例',
  legend: '● 走过　○ 还没到　红点被打回　斜纹跳过　大圆点是现在停在哪：蓝 进行中，橙 等人，绿 做完了。点一行看经过；点头像或名字，把 @TA 放进输入框；点回复箭头，把这一条引用进去。',
  offline: '离线：看到的是上次连上时的样子', gone: '这块板的文件不在了',
  reminder: (tasks) => `团队看板到点了：请用 team-board__record 记一下进度（${list(tasks, '「', '」', '')}）。改了什么写什么；没变化就原样再记一次 task.now。记完即可，不用回复。`,
}

const EN = {
  lang: 'en', app: 'Team Board', openInGroup: 'Open Team Board in a group', ownBoard: 'Each group has its own board', left: 'Former member',
  every: 'Reminders', everyHelp: 'Only reporters with something in progress are reminded. Each reminder is one agent turn, paid from its owner’s quota. It stops once the item is Waiting or Done, or when reminders are off.',
  intervals: { 0: 'Off', 30: 'Every 30 minutes', 60: 'Every hour', 120: 'Every 2 hours' },
  off: (asked) => `Nobody is woken. Turned on now, it would remind ${asked} ${asked === 1 ? 'reporter' : 'reporters'}`,
  cost: (asked, turns) => `Reminding ${asked} ${asked === 1 ? 'reporter' : 'reporters'} · up to ${turns} agent turns a day · does not stop by itself`,
  mention: (name) => `@${name}, `, mentionTitle: (name) => `@${name} in the message box`, cite: 'Cite this item in chat',
  never: 'no record yet', reporter: 'Reporter', lost: (hours) => `May be lost · silent for ${hours < 48 ? `${hours} h` : `${Math.floor(hours / 24)} days`}`,
  stages: { 定位: 'Scope', 设计: 'Design', 拍板: 'Decide', 实现: 'Build', 我验: 'Verify', 你验: 'Review', 发布: 'Ship' },
  states: { doing: 'In progress', wait: 'Waiting', done: 'Done' },
  filters: { all: 'All', mine: 'Mine', wait: 'Waiting', doing: 'In progress', back: 'Sent back', done: 'Done' },
  thing: 'Item', now: 'Now', nothing: 'Nothing here right now', earlier: 'Finished earlier', noVersions: 'No versions recorded yet', oldVersions: 'Older versions',
  export: 'Export HTML', exportHelp: 'Makes the whole board into one web page that opens without gugu. It holds every item and its history, so look before you send it.',
  exported: (name) => `Saved to the chat's files: ${name}`, saveAs: 'Save to computer', forward: 'Forward', exportedAt: (when) => `Exported ${when}; later changes are not in it`,
  tasks: 'Tasks', versions: 'Versions', legendName: 'Legend',
  legend: '● passed　○ not reached　red: sent back　striped: skipped　The big dot is where it stands: blue in progress, orange waiting, green done. Verify is the agent’s own check, Review is yours. Click a row for its history; click a face or name to @ them in the message box, or the reply arrow to cite the item there.',
  offline: 'Offline: this is how it looked when last connected', gone: 'This board’s file is gone',
  reminder: (tasks) => `Team Board reminder: record progress with team-board__record (${list(tasks, '“', '”', ', ')}). Write what changed; if nothing did, record the same task.now again. No reply needed.`,
}

export const wordsFor = (locale) => (String(locale ?? '').startsWith('zh') ? ZH : EN)
