# 联机小游戏

群里一起玩的实时小游戏：五子棋、多人贪吃蛇、坦克大战、炸弹人。

What people read about this App in the market is in `store/`. This README and `CHANGELOG.md` are for the repository and are never shown in gugu.

Every game is one module on one shared piece, `net.js`: the group's file (`联机小游戏.games.json`) keeps what lasts, presence carries what moves. Each page moves its own player, judges hits on itself and draws the others smoothed; nobody hosts the game for everyone.

经典局默认联机。五子棋结算后，一席邀请、另一席接受才开镜像残局，第二局沿用原题并换色，胜场相同算平局。单人可轮流执两色演练。贪吃蛇撞停后可练接力果园；坦克和炸弹人持续复活，从标题菜单选择「结束我的本轮」后可练信标决胜和镜像爆破。练习只在本机进行，不上传分数，也不改变群里的战局。
