---
name: deck-local
description: 用本机现有工具做可编辑的 .pptx、加备注和原生图表、渲染检查。没有取 ppt-master 脚本时就按这个做。
---

# 本机做稿

## 用什么写
- 改聊天里已有的 .pptx：在咕咕里用 office 技能，原地改。
- 新做：有 python-pptx 就用它（`slide.notes_slide.notes_text_frame.text` 写备注，`shapes.add_chart` 加原生图表）；没有就问对方能不能装（`pip install python-pptx`，装进单独的虚拟环境）。对方给了模板就在模板的版式上做。

## 版面
- 13.333×7.5 英寸（16:9），四边至少留 0.5 英寸。
- 标题一行写结论，28 到 32 磅；正文不小于 18 磅；注释不小于 12 磅。
- 一页一个重点；数字用原生图表或一个大号数字，不贴整段文字。
- 中文字体指定微软雅黑（东亚字体也要设上），不然换台电脑版式会变。

## 渲染检查
```bash
soffice --headless --convert-to pdf --outdir out deck.pptx && pdftoppm -r 60 -png out/deck.pdf out/page
```
逐张看：文字溢出、重叠、孤字断行、对不齐、图表标签看不清。改完重新渲染。没有渲染工具就说没有渲染检查过。渲染用的是替代字体时也要说。
