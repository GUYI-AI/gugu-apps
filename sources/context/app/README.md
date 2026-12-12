# 上下文

每个文件夹里的智能体开工时读进来多少：规矩和记忆写了多少、最多读多少。

The page (`context.js`) only shows what is in the App's data folder. `finders/*.sh` are the scripts the host runs once the person enables them; `tools.js` is what agents call to save a new finder script, what they found reading a folder, and a snapshot before a change. Tests: `npm test` in `sources/context`.

What people read about this App in the market is in `store/`: `about*.md`, `screenshots/` and `whats-new.md` (this version's changes). What agents read is `contributes.instructions` in `manifest.json`, its tools and its skills. This README and `CHANGELOG.md` are for the repository and are never shown in gugu.
