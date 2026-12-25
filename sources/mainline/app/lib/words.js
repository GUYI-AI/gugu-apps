// The page's own words, in the person's language (zh or en). What agents write on the board stays as they wrote it.
const n = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`

export const WORDS = {
  zh: {
    app: '主线', line: '线', agents: '智能体', howOften: '多久问一次智能体', every: (minutes) => `每 ${minutes} 分钟问一次`,
    openInChat: '在一个群里打开主线', openInChatHint: '每个群有自己的一块板', unknownAgent: '不在这个群里的智能体',
    status: { draft: '草稿', open: '开着', merged: '已合' },
    agentLeft: '它已经不在这个群里了。', remindFailed: (reason) => `没提醒到：${reason}`, mentionFailed: (reason) => `没放进输入框：${reason}`,
    mention: '在输入框里 @ 它', reminded: '已提醒', remindedName: (name) => `已提醒 ${name}`, remind: '提醒它更新这条线', remindName: (name) => `提醒 ${name} 更新`,
    updated: '更新 ', noTasks: '还没有任务', noTasksHint: '智能体把第一个 PR 放进线里，这里就有了',
    unmerged: (count) => `${count} 个没合`, allMerged: '都合了', noPrs: '还没有 PR', merged: (count) => `已合 ${count}`, mergedList: (count) => `已合 ${count} 个`,
    tasks: '任务', pickTask: '选一个任务', who: '谁在干', lead: '总管', noLead: '还没人写', lastUpdate: '最近更新', report: '报告',
    stopped: (name, pr) => `${name} 想把 ${pr} 改成「已合」，没改成。`, stoppedWhy: (ahead) => `它前面还有 ${ahead.length} 个没合：${ahead.join('、')}。要先调位置，才能改。 · `,
    moved: (from, to, why) => `从第 ${from} 格调到第 ${to} 格：${why}`, blocked: '想改成「已合」，被挡住了', together: '这一格要一起合',
    lineAllMerged: '这条线上的都合了', lineEmpty: '这条线上还没有 PR',
    noAgents: '还没有智能体用过主线', list: (names) => names.join('、'), under: (count) => `下面 ${count} 个`, withoutLead: '还没写总管',
    offline: '离线：看到的是上次连上时的样子', gone: '这块板的文件不在了',
    reminder: (tasks) => `主线面板提醒：请用 mainline__line 更新「${tasks.join('」「')}」这条线。PR 有变化就 put / move / set；没变化就对任意一个 PR 再 set 一次原来的状态，并带上 say 写一句现在做到哪。`,
  },
  en: {
    app: 'Mainline', line: 'Line', agents: 'Agents', howOften: 'How often to ask agents', every: (minutes) => `Ask every ${minutes} min`,
    openInChat: 'Open Mainline in a chat', openInChatHint: 'Each chat has its own board', unknownAgent: 'An agent not in this chat',
    status: { draft: 'Draft', open: 'Open', merged: 'Merged' },
    agentLeft: 'This agent is no longer in the chat.', remindFailed: (reason) => `Could not send the reminder: ${reason}`, mentionFailed: (reason) => `Could not add the mention: ${reason}`,
    mention: 'Mention it in the message box', reminded: 'Reminded', remindedName: (name) => `Reminded ${name}`, remind: 'Remind it to update this line', remindName: (name) => `Remind ${name} to update`,
    updated: 'Updated ', noTasks: 'No tasks yet', noTasksHint: 'They show up here once an agent puts its first PR on a line',
    unmerged: (count) => `${count} to merge`, allMerged: 'All merged', noPrs: 'No PRs yet', merged: (count) => `${count} merged`, mergedList: (count) => `${count} merged`,
    tasks: 'Tasks', pickTask: 'Choose a task', who: 'Working on it', lead: 'Lead', noLead: 'Not set', lastUpdate: 'Last update', report: 'Report',
    stopped: (name, pr) => `${name} tried to mark ${pr} as merged. It was refused.`, stoppedWhy: (ahead) => `${n(ahead.length, 'PR')} ahead of it ${ahead.length === 1 ? 'is' : 'are'} not merged: ${ahead.join(', ')}. Move it first. · `,
    moved: (from, to, why) => `Moved from place ${from} to ${to}: ${why}`, blocked: 'Tried to mark as merged, refused', together: 'Merge these together',
    lineAllMerged: 'Everything on this line is merged', lineEmpty: 'No PRs on this line yet',
    noAgents: 'No agent has used Mainline yet', list: (names) => names.join(', '), under: (count) => `Leads ${n(count, 'agent')}`, withoutLead: 'No lead set',
    offline: 'Offline. This is the board as of the last connection.', gone: 'This board’s file is gone',
    reminder: (tasks) => `Mainline reminder: update the line of ${tasks.map((task) => `“${task}”`).join(', ')} with mainline__line. If a PR changed, use put / move / set. If nothing changed, set any PR to the status it already has, and use say to write where the work is now.`,
  },
}

export const wordsFor = (locale) => /^zh/i.test(locale ?? '') ? WORDS.zh : WORDS.en
