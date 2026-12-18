// Use the same host locale as gugu-time. File contents and CEL variable names are user data.
export const isChinese = (locale) => locale.toLowerCase().startsWith('zh');

const zh = {
  name: '大汗', title: '大汗 · 关注', refresh: '刷新', watches: '关注', rules: '规则',
  followHelp: '让智能体用 <code>khan__follow</code> 关注另一个智能体。每个智能体在圈上只出现一次；亮点顺着线跑向收提醒的那个，线越粗、亮点越多，提醒得越多；带外圈的是收提醒的智能体。点一个智能体打开它的会话。',
  syntax: '一行一条：<code>wake [after 10m] [every 30m] [max 3] [where 条件] if|unless 条件 : "话"</code>；<code>every 2m</code> 设巡查间隔。条件写法同群文件夹规则（CEL 子集）。',
  variables: '变量', recent: '最近触发',
  agentsFailed: '读不到智能体',
  graphLabel: (watches, agents) => `${watches} 条关注 · ${agents} 个智能体`,
  file: (name) => `规则文件：${name}，改了即刻生效`, noFile: '还没有规则文件：让智能体把一个群里的 .txt 交给 khan__watch',
  beat: (time, n) => `上次巡查 ${time}，${n} 个智能体`, noBeat: '还没巡查过', lastError: '上次出错',
  failed: '未送达', sent: (n) => `已叫醒（第 ${n} 次）`, none: '还没有触发过', unnamed: '未命名智能体', gone: '已离开', facesFailed: '读不到智能体头像，先用名字首字',
  levels: { trouble: '出问题时提醒', needs_you: '出问题或等人时提醒', everything: '出问题、等人或完成时提醒' },
  events: { failed: '报错了', gone: '已离开', stuck: '长时间没有新动作', waiting: '正在等人处理', done: '做完了一轮' },
  delivered: '已提醒', by: (name) => name + ' 发起', timeout: (n) => `连续 ${n} 分钟无新动作算卡住`,
  cancel: '取消关注', cancelled: '已取消关注', noWatches: '还没有关注',
  actionFailed: '操作失败', openFailed: '打不开这个会话', rulesFailed: '打不开规则文件',
  settingsFailed: '读不到盯梢设置，先用默认规则。',
};

const en = {
  name: 'Khan', title: 'Khan · Watches', refresh: 'Refresh', watches: 'Watches', rules: 'Rules',
  followHelp: 'Ask an agent to use <code>khan__follow</code> to watch another agent. Each agent appears once on the ring; sparks run along each line toward the agent alerted, and a thicker line with more sparks alerts on more; agents with an outer ring receive alerts. Select an agent to open its session.',
  syntax: 'One line per statement. <code>wake [after 10m] [every 30m] [max 3] [where condition] if|unless condition : "message"</code>; <code>every 2m</code> sets how often Khan checks. Conditions use the same CEL subset as folder rules.',
  variables: 'Variables', recent: 'Recent alerts',
  agentsFailed: 'Could not read agents',
  graphLabel: (watches, agents) => `${watches} ${watches === 1 ? 'watch' : 'watches'} · ${agents} ${agents === 1 ? 'agent' : 'agents'}`,
  file: (name) => `Rules file: ${name}. Changes apply automatically.`, noFile: 'Ask an agent to give khan__watch a text file from a chat.',
  beat: (time, n) => `Last check at ${time} · ${n} agents`, noBeat: 'No checks yet', lastError: 'Last error',
  failed: 'Not delivered', sent: (n) => `Alert sent (#${n})`, none: 'No alerts yet', unnamed: 'Unnamed agent', gone: 'Gone', facesFailed: 'Could not read agent faces; showing initials',
  levels: { trouble: 'Trouble', needs_you: 'Trouble and requests for help', everything: 'All alerts including completion' },
  events: { failed: 'Error', gone: 'Gone', stuck: 'No recent activity', waiting: 'Waiting for help', done: 'Turn completed' },
  delivered: 'Delivered', by: (name) => 'By ' + name, timeout: (n) => `Stuck after ${n} min without activity`,
  cancel: 'Stop watching', cancelled: 'Watch stopped', noWatches: 'No watches yet',
  actionFailed: 'Action failed', openFailed: 'Could not open session', rulesFailed: 'Could not open rules file',
  settingsFailed: 'Could not read watch settings. Using the default rules.',
};

export const wordsFor = (locale) => isChinese(locale) ? zh : en;
