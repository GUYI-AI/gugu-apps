---
name: screening-and-cs
description: 挑论文和做文献表的轻量流程：先定纳入条件、逐篇判是/可能/否、每格附原文依据；计算机和语言处理方向的来源、引用追踪和发表版本核对；GB/T 7714 写法。挑几篇到几十篇做综述时先读。
---

# 筛选和做表

用户要的是几篇到几十篇的表，不是系统综述时按这个做，不走双人筛选和 PRISMA。

1. 把研究问题写成两三句，列纳入条件（年份、对象、方法、语言）。
2. 检索后先看标题和摘要，每个条件判是、可能、否。全部是才纳入；有可能的读正文再定。记下排除理由。
3. 定表格列。先拿三篇试填，列不合适就改，再填全部。
4. 每一格能指出来自论文哪一段；只看了摘要的标「据摘要」。
5. 表后写检索式、来源、日期、纳入和排除的篇数。

## 计算机和语言处理
- 来源：arXiv、ACL Anthology（aclanthology.org）、OpenReview（openreview.net）、Semantic Scholar、OpenAlex。全文：arXiv 的 `arxiv.org/html/<编号>`。
- 引用追踪（Semantic Scholar 无密钥常被限流）：`https://api.openalex.org/works?filter=cites:W编号&sort=cited_by_count:desc&per-page=25`
- 必做：每篇预印本查一遍是否已正式发表（按标题查 OpenAlex 和 ACL Anthology），有就引发表版。

## GB/T 7714
期刊：作者. 题名[J]. 刊名, 年, 卷(期): 起止页. DOI.
会议：作者. 题名[C]//会议录名. 出版地: 出版者, 年: 起止页.
预印本：作者. 题名[EB/OL]. (发布日期)[引用日期]. 网址.
三位以上作者列前三位加“等”（英文 et al）。以学校或期刊的要求为准。
