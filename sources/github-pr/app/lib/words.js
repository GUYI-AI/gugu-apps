// The App's own words, in the person's language (zh or en). What GitHub answers stays as GitHub wrote it.
const files = (n) => `${n} ${n === 1 ? 'file' : 'files'}`
const checks = (n) => `${n} ${n === 1 ? 'check' : 'checks'}`

export const WORDS = {
  zh: {
    loadingPr: '正在读取 PR…', loadingDiff: '正在读取改动…', loadingList: '正在读取这个群的 PR…',
    allPrs: '全部 PR', anotherPr: '换一个 PR', otherPrs: '打开其它 PR', refresh: '刷新', open: '打开', cancel: '取消',
    openOnGithub: '在 GitHub 打开', openGithubFailed: (reason) => `没能打开 GitHub：${reason}`,
    state: { open: '打开', draft: '草稿', merged: '已合并', closed: '已关闭' },
    phoneOnly: '手机上只显示发卡时的信息；检查、改动和合并请在电脑上看',
    prLink: 'PR 链接', prLinkExample: 'https://github.com/owner/repo/pull/123 或 owner/repo#123', openOne: '打开一个 PR', openOneHint: '贴 PR 链接，或让智能体把 PR 发成群里的卡片',
    tokenHint: 'GitHub 细粒度 token：仓库权限里 Pull requests 读写、Contents 只读', chooseFailed: '没能完成凭据设置，请重试',
    personMustChoose: '这台电脑上还没有给这个 App 选 github.com 的凭据，需要人来选',
    chooseInPermissions: (problem) => `${problem}。在 App 的权限里为 github.com 选一份凭据（密码库读不了时看「设置 › 密码」），然后点刷新`,
    tokenHelpFailed: '没能打开 GitHub 凭据帮助，请重试', needToken: '需要一份 ', token: 'GitHub 细粒度 token', tokenScopes: '：选上这些仓库，Pull requests 读写，Contents 只读',
    setUp: '设置凭据', noCredential: '还没有给这个 App 选 GitHub 凭据',
    youApproved: '你已批准', youRequested: '你请求了修改', onOldCommit: '（旧提交）', askedYou: '请你评审',
    onlyPeopleMerge: '只有人能合并', checkingAgain: '正在核对…', files: (n) => `${n} 个文件`, viewChanges: '查看改动', review: '评审', merge: '合并',
    changesOf: (pr) => `${pr} 的改动`, openDiffFailed: (reason) => `没能打开改动：${reason}`, stateChanged: (line) => `状态变了：${line}`,
    mergeTitle: (pr) => `合并 ${pr}？`, reviewTitle: (pr) => `评审 ${pr}`, cannotReview: '这个 PR 现在不能评审', newCommits: (sha) => `有新提交（${sha}），先看一眼改动再评审`,
    chatPrs: '这个群里的 PR', listFailed: '没能读完这个群的 PR，请刷新重试', noPrs: '这个群里还没有 PR',
    noPrsHint: '把 PR 链接发到群里，或者让智能体把 PR 发成卡片（「把这个 PR 发到群里：<链接>」），它就会出现在这里',
    credentialOff: 'GitHub 凭据不可用', statusUnread: (code) => `GitHub 状态读不到${code ? `（${code}）` : ''}`, credentialOffList: 'GitHub 凭据不可用，状态读不到',

    fromCard: '从 PR 卡片打开这里', mergeNote: '如果这期间有人推了新提交，GitHub 会拒绝这次合并，卡片会刷新给你再看一眼。', confirmMerge: '确认合并', merging: '正在合并…',
    personMerges: '合并要由人来点', methodNotKept: (reason) => `没能记住合并方式：${reason}`, mergedAt: (sha) => `已合并 · ${sha}`,
    mergeInto: '合并到', checkedNow: ' · 刚刚重新核对', checks: '检查', account: '身份', yourGithub: (login) => `你的 GitHub：${login}`, method: '方式',

    renamed: '改名', noDiff: '二进制文件或改动太大，GitHub 没给出 diff', fileDeleted: '整个文件删除', moreFiles: '再读 100 个文件',

    approve: '批准', approveHelp: '可以合并', requestChanges: '请求修改', requestChangesHelp: '合并前要先改', comment: '评论', commentHelp: '只说说看法，不表态',
    summary: '说明', summaryHint: '说明（批准时可以不写）', submitReview: '提交评审', commentEmpty: '评论要写点内容', requestEmpty: '请求修改要写明要改什么', submitting: '正在提交…',
    personReviews: '评审要由人来提交', approved: '已批准', requested: '已请求修改', commented: '已评论', approvedBefore: ' · 你已批准过', requestedBefore: ' · 你请求过修改',

    noRepo: '卡片里没有写是哪个仓库的 PR（data.repo 应写成 owner/repo）', badRepo: (repo) => `「${repo}」不是 GitHub 仓库名（应写成 owner/repo）`, badNumber: (number) => `PR 号不对：「${number}」`,
    badRef: '认不出这个 PR：贴 PR 链接，或写成 owner/repo#123',
    requestedBy: (names, total) => `${names.join('、')}${total > names.length ? ` 等 ${total} 人` : ''} 请求修改`,
    approvals: (count, stale) => count ? `已获 ${count} 个批准${stale ? `（${stale} 个在旧提交上）` : ''}` : '还没有批准',
    names: (shown, total) => shown.join(' · ') + (total > shown.length ? ` 等 ${total} 项` : ''),
    passed: (n) => `${n} 项检查通过`, mergedBy: (login, base) => `由 ${login} 合并进 ${base}`, closedUnmerged: '已关闭，没有合并',
    draft: '草稿', draftLine: '草稿 PR：标记为可评审后才能合并', conflict: '有冲突', conflictLine: (base) => `与 ${base} 有冲突，需要先把 ${base} 合进来`,
    waitChecks: '等检查跑完', runningLine: (done, total, names) => `检查进行中 ${done}/${total} · ${names} 还在跑`, checksFailed: '检查失败', failedLine: (n, names) => `${n} 项失败：${names}`,
    computing: 'GitHub 还在算', computingLine: 'GitHub 还在计算能否合并，稍后点刷新再看', behind: (base) => `落后于 ${base}`, behindLine: (base) => `落后于 ${base}，需要先把 ${base} 合进来`,
    changesRequested: '有人请求修改', protection: '分支保护未满足', waitApproval: '等批准', protectionLine: '分支保护还有条件没满足', approvalLine: '还差非作者的批准',
    badCredential: 'GitHub 不认这份凭据（过期或被撤销）：在这个 App 的权限里换一份，或在「设置 › 密码」里更新它', notFound: '找不到这个 PR，或者你的 GitHub 账号看不到它',
    rateLimit: 'GitHub 接口用量到上限了，过一会儿再试', orgRestricts: '这个组织限制了 OAuth App 访问：组织管理员在 GitHub 上批准咕咕后再试', pushed: 'PR 有新提交，已经刷新，再看一眼',
    refused: (reason) => `GitHub 没收下：${reason || '内容不对'}`, mergeRefused: (reason) => `GitHub 不让合并：${reason || '状态不满足'}`, answered: (status, message) => `GitHub 返回 ${status}${message ? '：' + message : ''}`,
    methods: { merge: '创建合并提交', squash: '压缩合并（squash）', rebase: '变基合并（rebase）' },
  },
  en: {
    loadingPr: 'Loading the PR…', loadingDiff: 'Loading the changes…', loadingList: 'Loading this chat’s PRs…',
    allPrs: 'All PRs', anotherPr: 'Another PR', otherPrs: 'Open another PR', refresh: 'Refresh', open: 'Open', cancel: 'Cancel',
    openOnGithub: 'Open on GitHub', openGithubFailed: (reason) => `Could not open GitHub: ${reason}`,
    state: { open: 'Open', draft: 'Draft', merged: 'Merged', closed: 'Closed' },
    phoneOnly: 'Shown as sent. Open it on a computer to review or merge.',
    prLink: 'PR link', prLinkExample: 'https://github.com/owner/repo/pull/123 or owner/repo#123', openOne: 'Open a PR', openOneHint: 'Paste a PR link, or ask an agent to send the PR to the chat as a card',
    tokenHint: 'A GitHub fine-grained token with these repository permissions: Pull requests read and write, Contents read-only', chooseFailed: 'Could not set up the credential. Try again.',
    personMustChoose: 'No github.com credential is chosen for this App on this computer. A person has to choose one.',
    chooseInPermissions: (problem) => `${problem.replace(/\.$/, '')}. Choose a github.com credential in the App’s permissions (if the vault cannot be read, see Settings › Passwords), then refresh.`,
    tokenHelpFailed: 'Could not open GitHub’s token page. Try again.', needToken: 'You need a ', token: 'GitHub fine-grained token', tokenScopes: ' for these repositories: Pull requests read and write, Contents read-only',
    setUp: 'Set up credential', noCredential: 'No GitHub credential is chosen for this App',
    youApproved: 'You approved', youRequested: 'You requested changes', onOldCommit: ' (older commit)', askedYou: 'Your review is requested',
    onlyPeopleMerge: 'Only people can merge', checkingAgain: 'Checking…', files, viewChanges: 'View changes', review: 'Review', merge: 'Merge',
    changesOf: (pr) => `Changes in ${pr}`, openDiffFailed: (reason) => `Could not open the changes: ${reason}`, stateChanged: (line) => `The PR has changed: ${line}`,
    mergeTitle: (pr) => `Merge ${pr}?`, reviewTitle: (pr) => `Review ${pr}`, cannotReview: 'This PR cannot be reviewed now', newCommits: (sha) => `New commits (${sha}). Look at the changes before you review.`,
    chatPrs: 'PRs in this chat', listFailed: 'Could not load all of this chat’s PRs. Refresh to try again.', noPrs: 'No PRs in this chat yet',
    noPrsHint: 'Send a PR link to the chat, or ask an agent to send the PR as a card (“Send this PR to the chat: <link>”), and it shows up here',
    credentialOff: 'GitHub credential unavailable', statusUnread: (code) => `Could not read the GitHub status${code ? ` (${code})` : ''}`, credentialOffList: 'The GitHub credential is unavailable, so statuses cannot be read',

    fromCard: 'Open this from a PR card', mergeNote: 'If someone pushes new commits in the meantime, GitHub refuses this merge and the card refreshes so you can look again.', confirmMerge: 'Merge', merging: 'Merging…',
    personMerges: 'A person has to confirm the merge', methodNotKept: (reason) => `Could not remember the merge method: ${reason}`, mergedAt: (sha) => `Merged · ${sha}`,
    mergeInto: 'Merge into', checkedNow: ' · checked just now', checks: 'Checks', account: 'Account', yourGithub: (login) => `Your GitHub: ${login}`, method: 'Method',

    renamed: 'Renamed', noDiff: 'Binary file or too many changes: GitHub gave no diff', fileDeleted: 'File deleted', moreFiles: 'Load 100 more files',

    approve: 'Approve', approveHelp: 'Ready to merge', requestChanges: 'Request changes', requestChangesHelp: 'Must be addressed before merging', comment: 'Comment', commentHelp: 'Feedback without a verdict',
    summary: 'Summary', summaryHint: 'Summary (optional when approving)', submitReview: 'Submit review', commentEmpty: 'Write a comment first', requestEmpty: 'Say what needs to change', submitting: 'Submitting…',
    personReviews: 'A person has to submit the review', approved: 'Approved', requested: 'Requested changes', commented: 'Commented', approvedBefore: ' · you approved before', requestedBefore: ' · you requested changes before',

    noRepo: 'The card does not say which repository the PR is in (data.repo should be owner/repo)', badRepo: (repo) => `“${repo}” is not a GitHub repository name (it should be owner/repo)`, badNumber: (number) => `Not a PR number: “${number}”`,
    badRef: 'Not a PR: paste a PR link, or write owner/repo#123',
    requestedBy: (names, total) => `${names.join(', ')}${total > names.length ? ` and ${total - names.length} more` : ''} requested changes`,
    approvals: (count, stale) => count ? `${count} ${count === 1 ? 'approval' : 'approvals'}${stale ? ` (${stale} on an older commit)` : ''}` : 'No approvals yet',
    names: (shown, total) => shown.join(' · ') + (total > shown.length ? ` and ${total - shown.length} more` : ''),
    passed: (n) => `${checks(n)} passed`, mergedBy: (login, base) => `Merged into ${base} by ${login}`, closedUnmerged: 'Closed without merging',
    draft: 'Draft', draftLine: 'Draft PR: mark it ready for review before merging', conflict: 'Conflicts', conflictLine: (base) => `Conflicts with ${base}. Merge ${base} into this branch first.`,
    waitChecks: 'Checks running', runningLine: (done, total, names) => `Checks ${done}/${total} · running: ${names}`, checksFailed: 'Checks failed', failedLine: (n, names) => `${n} failed: ${names}`,
    computing: 'GitHub is checking', computingLine: 'GitHub is still working out whether this can merge. Refresh in a moment.', behind: (base) => `Behind ${base}`, behindLine: (base) => `Behind ${base}. Merge ${base} into this branch first.`,
    changesRequested: 'Changes requested', protection: 'Blocked by branch rules', waitApproval: 'Needs approval', protectionLine: 'branch protection rules are not met', approvalLine: 'needs an approval from someone other than the author',
    badCredential: 'GitHub rejected this credential (expired or revoked). Choose another in this App’s permissions, or update it in Settings › Passwords.', notFound: 'PR not found, or your GitHub account cannot see it',
    rateLimit: 'GitHub’s request limit is reached. Try again later.', orgRestricts: 'This organization restricts OAuth Apps. Ask an owner to approve Gugu on GitHub, then try again.', pushed: 'The PR has new commits and was refreshed. Look again.',
    refused: (reason) => `GitHub did not accept it: ${reason || 'invalid content'}`, mergeRefused: (reason) => `GitHub refused the merge: ${reason || 'requirements not met'}`, answered: (status, message) => `GitHub answered ${status}${message ? ': ' + message : ''}`,
    methods: { merge: 'Create a merge commit', squash: 'Squash and merge', rebase: 'Rebase and merge' },
  },
}

let words = WORDS.zh
/** Set once per page, from the host's `locale`, before anything is drawn. */
export function setLocale(locale) {
  words = /^zh/i.test(locale ?? '') ? WORDS.zh : WORDS.en
  globalThis.document?.documentElement.setAttribute('lang', words === WORDS.zh ? 'zh-CN' : 'en')
}
export const t = () => words
