// The arcade's words: Chinese for a zh client, English for any other.
const WORDS = {
  zh: {
    contextFailed: '没能读取联机小游戏的打开位置。', gameFailed: '没能打开这个群的联机小游戏。',
    app: '联机小游戏', gamesLabel: '游戏', openInGroup: '在群里打开', openHint: '群聊 → 应用 → 联机小游戏，群里的人一起玩', left: '已离开的成员',
    gomoku: '五子棋', snake: '贪吃蛇', tanks: '坦克大战', bomber: '炸弹人',
    sit: { b: '执黑', w: '执白' }, stand: { b: '离开黑座', w: '离开白座' }, colour: { b: '黑', w: '白' },
    local: '本机练习', classic: '回到经典', finish: '结束我的本轮', finished: '本轮结束', cleared: '练习完成',
    round: n => '残局第 ' + n + ' 盘', stage: n => '第 ' + n + ' 关',
    progress: { snake: n => '已吃 ' + n + '/3', tanks: n => '已占 ' + n + '/3', bomber: n => '已炸 ' + n + '/3' },
    goal: { snake: '按亮环顺序吃果', tanks: '在圈内停留 2 秒', bomber: '炸掉三块标记砖并脱身' },
    accept: '接受残局', invite: '邀请下残局', cancel: '取消邀请', waiting: '等对方同意', draw: '平局',
    swapped: '已换色', moves: n => '首次连五：' + n + ' 步', move: (c) => c + '棋落子',
    empty: '空位', gone: (n) => `${n}（已离开）`, won: (n) => `${n} 赢了`, you: '（你）', again: '再来一局',
    playing: n => `${n} 人在玩`,
    respawn: '复活中　', sep: '　', fire: '开火', tankScore: '击毁/被毁', drop: '放炸弹', fresh: '新的一局', bombScore: '炸到/被炸',
    snakeMove: '方向键 / WASD / 滑动', snakeStart: '点一下或按空格开始', best: '最佳',
  },
  en: {
    contextFailed: 'Could not read where Arcade was opened.', gameFailed: 'Could not open this group’s Arcade game.',
    app: 'Arcade', gamesLabel: 'Games', openInGroup: 'Open it in a group', openHint: 'Group chat → Apps → Arcade, and everyone in the group plays', left: 'A member who left',
    gomoku: 'Gomoku', snake: 'Snake', tanks: 'Tanks', bomber: 'Bomber',
    sit: { b: 'Play black', w: 'Play white' }, stand: { b: 'Leave black', w: 'Leave white' }, colour: { b: 'Black', w: 'White' },
    local: 'Local practice', classic: 'Back to classic', finish: 'End my round', finished: 'Round over', cleared: 'Practice complete',
    round: n => 'Mirror round ' + n, stage: n => 'Stage ' + n,
    progress: { snake: n => 'Eaten ' + n + '/3', tanks: n => 'Captured ' + n + '/3', bomber: n => 'Cleared ' + n + '/3' },
    goal: { snake: 'Follow the lit rings', tanks: 'Hold each circle for 2s', bomber: 'Clear the three marked bricks and escape' },
    accept: 'Accept mirror', invite: 'Invite to mirror', cancel: 'Cancel invite', waiting: 'Waiting for the other player', draw: 'Draw',
    swapped: 'Colours swapped', moves: n => 'First five in ' + n + ' moves', move: (c) => c + ' to move',
    empty: 'open', gone: (n) => `${n} (left)`, won: (n) => `${n} wins`, you: ' (you)', again: 'Play again',
    playing: n => `${n} playing`,
    respawn: 'Respawning  ', sep: '  ', fire: 'Fire', tankScore: 'Kills/deaths', drop: 'Drop bomb', fresh: 'New round', bombScore: 'Kills/deaths',
    snakeMove: 'Arrows / WASD / swipe', snakeStart: 'Tap or press Space to start', best: 'best',
  },
}

export const wordsFor = (locale) => WORDS[String(locale ?? '').startsWith('zh') ? 'zh' : 'en']
