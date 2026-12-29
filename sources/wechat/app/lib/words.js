const zh = {
  title: '微信', pitch: '在微信里和你的智能体聊天', agent: '对接智能体', 
  connect: '连接微信', scan: '用微信扫一扫', waiting: '等待扫码', scanned: '已扫码，请在手机上确认', loading: '正在取二维码',
  verify: '输入手机微信上显示的数字', wrongCode: '数字不对，请重新输入', confirm: '确认', cancel: '取消', again: '换一张二维码',
  connected: '微信已连接', expiredTitle: '微信登录已失效', running: '收发中', retrying: '连接不上，正在重试', paused: '请断开后重新扫码',
  push: '智能体主动消息推到微信', computer: '收发的电脑', thisComputer: '这台电脑', last: '最近一条', none: '还没有',
  disconnect: '断开连接', disconnectAsk: '断开后微信里发的话不再送到智能体。', keep: '保留',
  onPhone: '在电脑上打开「微信」应用扫码和管理。发来的话在那个智能体的私聊里。',
  failed: {
    expired: '二维码过期了', verify_blocked: '数字输错太多次，请换一张二维码', already_bound: '这个微信已经连着别处，请在微信里解除后重试',
    network: '连不上微信服务', protocol: '微信返回了看不懂的结果',
  },
  voiceUnread: '[语音，没有转写文字]', mediaUnread: '[图片或文件，暂时转不过来]',
  noAgentNotice: '还没选智能体。请在电脑上打开咕咕的「微信」应用选一个。',
  deliverFailed: '这条没能送到智能体，请稍后再发一次。',
  needsYou: '智能体在电脑上等你确认，确认后才会接着回复。',
  computerOff: '连不上智能体所在的电脑（可能没开机），这条没送到。那台电脑开机联网后请再发一次。',
  agentGone: '这个智能体已经不在了，这条没送到。请在电脑上打开咕咕的「微信」应用另选一个。',
  lostAgent: '连不上智能体所在的电脑了（可能关机了）。两小时内恢复在线，回复会接着发来。',
}
const en = {
  title: 'WeChat', pitch: 'Talk to your agent from WeChat', agent: 'Agent', 
  connect: 'Connect WeChat', scan: 'Scan with WeChat', waiting: 'Waiting for the scan', scanned: 'Scanned. Confirm on your phone', loading: 'Getting a QR code',
  verify: 'Enter the number WeChat shows on your phone', wrongCode: 'Wrong number. Try again', confirm: 'Confirm', cancel: 'Cancel', again: 'New QR code',
  connected: 'WeChat connected', expiredTitle: 'WeChat login expired', running: 'Sending and receiving', retrying: 'Cannot connect, retrying', paused: 'Disconnect and scan again',
  push: 'Send the agent\'s own messages to WeChat', computer: 'Computer', thisComputer: 'This computer', last: 'Last message', none: 'None yet',
  disconnect: 'Disconnect', disconnectAsk: 'Messages from WeChat will no longer reach your agent.', keep: 'Keep',
  onPhone: 'Open the WeChat App on your computer to scan and manage it. Messages arrive in your private chat with that agent.',
  failed: {
    expired: 'The QR code expired', verify_blocked: 'Too many wrong numbers. Get a new QR code', already_bound: 'This WeChat is connected elsewhere. Remove it in WeChat and try again',
    network: 'Cannot reach WeChat', protocol: 'WeChat answered something unexpected',
  },
  voiceUnread: '[Voice message without a transcript]', mediaUnread: '[Picture or file, not supported yet]',
  noAgentNotice: 'No agent chosen yet. Open the WeChat App in Gugu on your computer and pick one.',
  deliverFailed: 'This message could not reach your agent. Please send it again later.',
  needsYou: 'Your agent is waiting for your confirmation on the computer.',
  computerOff: 'Cannot reach the computer your agent is on (it may be off), so this message was not delivered. Send it again once that computer is on.',
  agentGone: 'That agent is gone, so this message was not delivered. Open the WeChat App in Gugu on your computer and pick another.',
  lostAgent: 'Cannot reach the computer your agent is on (it may have shut down). If it is back within two hours, the reply will still arrive.',
}
export const WORDS = { zh, en }
export const wordsFor = (locale) => (/^zh/i.test(locale ?? '') ? zh : en)
