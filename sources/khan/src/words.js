// Use the same host locale as gugu-time. File contents and CEL variable names are user data.
export const isChinese = (locale) => locale.toLowerCase().startsWith('zh');

const zh = {
  name: '大汗', title: '大汗 · 全舰队', refresh: '刷新', board: '看板', watches: '关注', rules: '规则',
  individual: '单人关注', followHelp: '让智能体用 <code>khan__follow</code> 关注另一个智能体。默认只在出问题时提醒，也可以加上等人处理和完成提醒。',
  syntax: '一行一条：<code>wake [after 10m] [every 30m] [max 3] [where 条件] if|unless 条件 : "话"</code>，<code>where</code> / <code>hide if</code> 条件，<code>columns</code> / <code>group</code> / <code>every</code>。条件写法同群文件夹规则（CEL 子集）。',
  variables: '变量', recent: '最近触发',
  headings: {
    id: '智能体编号', title: '智能体', state: '状态代码', state_label: '状态', status: '运行状态',
    detail: '状态详情', failure: '故障类型', machine: '设备', model: '模型', provider: '运行引擎',
    transport: '交互方式', parent: '上级智能体', parent_id: '上级编号', idle_minutes: '距上次活动',
    pending: '待审批', queued: '排队消息', is_generating: '正在生成',
  },
  here: '本机', now: '刚刚', yes: '是', no: '否', agentsFailed: '读不到智能体',
  summary: (c) => `${c.total} 个智能体 · 运行中 ${c.running} · 后台 ${c.parked} · 等你 ${c.needs_user} · 出错 ${c.error}`,
  machines: '设备', unreachable: '读不到的设备', remote: '远端列表', offline: '（离线）',
  empty: '没有要看的智能体', toggle: (shown, n) => `${shown ? '收起' : '显示'}按规则隐藏的 ${n} 个智能体`,
  invalid: (n) => `规则有 ${n} 处读不懂，见「规则」页`,
  file: (name) => `规则文件：${name}，改了即刻生效`, noFile: '还没有规则文件：让智能体把一个群里的 .txt 交给 khan__watch',
  beat: (time, n) => `上次巡查 ${time}，${n} 个智能体`, noBeat: '还没巡查过', lastError: '上次出错',
  failed: '未送达', sent: (n) => `已叫醒（第 ${n} 次）`, none: '还没有触发过', unnamed: '未命名智能体',
  levels: { trouble: '出问题时提醒', needs_you: '出问题或等人时提醒', everything: '出问题、等人或完成时提醒' },
  events: { failed: '报错了', gone: '已离开', stuck: '长时间没有新动作', waiting: '正在等人处理', done: '做完了一轮' },
  delivered: '已提醒', by: (name) => name + ' 发起', timeout: (n) => `连续 ${n} 分钟无新动作算卡住`,
  cancel: '取消关注', cancelled: '已取消关注', noWatches: '还没有关注',
  actionFailed: '操作失败', openFailed: '打不开这个会话', rulesFailed: '打不开规则文件',
  settingsFailed: '读不到盯梢设置，看板先用默认规则。',
};

const en = {
  name: 'Khan', title: 'Khan · Fleet', refresh: 'Refresh', board: 'Board', watches: 'Watches', rules: 'Rules',
  individual: 'Individual watches', followHelp: 'Ask an agent to use <code>khan__follow</code> to watch another agent. Get alerts for trouble, and optionally for requests for help and completed turns.',
  syntax: 'One line per statement. <code>wake [after 10m] [every 30m] [max 3] [where condition] if|unless condition : "message"</code>. Use <code>where</code>, <code>hide if</code>, <code>columns</code>, <code>group</code> and <code>every</code>. Conditions use the same CEL subset as folder rules.',
  variables: 'Variables', recent: 'Recent alerts',
  headings: {
    id: 'Agent ID', title: 'Agent', state: 'State code', state_label: 'Status', status: 'Runtime status',
    detail: 'Status details', failure: 'Failure', machine: 'Device', model: 'Model', provider: 'Provider',
    transport: 'Transport', parent: 'Parent', parent_id: 'Parent ID', idle_minutes: 'Since last activity',
    pending: 'Pending approvals', queued: 'Queued messages', is_generating: 'Generating',
  },
  here: 'This computer', now: 'Just now', yes: 'Yes', no: 'No', agentsFailed: 'Could not read agents',
  summary: (c) => `${c.total} agents · ${c.running} running · ${c.parked} in background · ${c.needs_user} need you · ${c.error} errors`,
  machines: 'Devices', unreachable: 'Unreachable devices', remote: 'Remote devices', offline: ' (offline)',
  empty: 'No agents to show', toggle: (shown, n) => `${shown ? 'Hide' : 'Show'} ${n} filtered agents`,
  invalid: (n) => `Found ${n} rule errors. See Rules.`,
  file: (name) => `Rules file: ${name}. Changes apply automatically.`, noFile: 'Ask an agent to give khan__watch a text file from a chat.',
  beat: (time, n) => `Last check at ${time} · ${n} agents`, noBeat: 'No checks yet', lastError: 'Last error',
  failed: 'Not delivered', sent: (n) => `Alert sent (#${n})`, none: 'No alerts yet', unnamed: 'Unnamed agent',
  levels: { trouble: 'Trouble', needs_you: 'Trouble and requests for help', everything: 'All alerts including completion' },
  events: { failed: 'Error', gone: 'Gone', stuck: 'No recent activity', waiting: 'Waiting for help', done: 'Turn completed' },
  delivered: 'Delivered', by: (name) => 'By ' + name, timeout: (n) => `Stuck after ${n} min without activity`,
  cancel: 'Stop watching', cancelled: 'Watch stopped', noWatches: 'No watches yet',
  actionFailed: 'Action failed', openFailed: 'Could not open session', rulesFailed: 'Could not open rules file',
  settingsFailed: 'Could not read watch settings. Showing the default board.',
};

export const wordsFor = (locale) => isChinese(locale) ? zh : en;
