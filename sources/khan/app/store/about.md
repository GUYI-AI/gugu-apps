你所有电脑上的 agent，一张表看全；再写几条规则，让大汗在该叫人的时候叫醒你的总管 agent。

## 看板

每台电脑上的每个 agent 一行：标题、在哪台机器、状态（和咕咕侧栏显示的一样）、多久没动静、有几个待批。读不到的机器单独列出来。显示哪几列、按什么分组、哪些收起来，都由规则文件决定。

## 唤醒规则

规则写在群里的一个文本文件里，一行一条，条件的写法和群文件夹规则一样：

    wake after 2m every 15m max 3 if state == "needs_user" : "车道在等人批准或回答"
    wake where parent == "总管" if count.running < 3 : "跑着的车道不到 3 条"

让一个 agent 调 `khan__watch` 并交给它这个文件，大汗就开始巡查（默认每 2 分钟一次）。规则命中时，它给这个 agent 发一条普通消息，写明是哪条规则、哪些车道；`after`、`every`、`max` 控制等多久再叫、隔多久再叫、最多叫几次。改规则文件会马上生效。文件是空的，就用默认规则：报错、等人批准、长时间没动静、engine 挂了、有机器读不到。

`state` 的取值：running、parked、needs_user、error、done、idle、online、none。agent 做完的结果被人看过之后，状态就从 done 变成 idle。

大汗只能看到状态、叫醒 agent，拦不住任何动作。
