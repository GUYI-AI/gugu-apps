---
name: dataflow-in-gugu
description: 在咕咕群聊里用 DataFlow 做数据准备的总流程：从群文件取数据 → 用 generating-dataflow-pipeline 搭流水线 → 本机运行 → 把流水线代码和结果放回群文件夹并汇报。有人在群里用自然语言提数据清洗、过滤、合成、打分类需求时先读这个。
---
# DataFlow in 咕咕

群里有人用自然语言提数据需求（"把这份数据清洗一下再合成 QA"），按下面五步做。

## 1. 取数据
- 数据是群文件 → `message_download_file` 拿到本机路径，复制到你的工作目录 `data/`（只读副本别改）。
- 需要 JSONL（一行一个 JSON 对象）。CSV/JSON 数组先自己转成 JSONL，告诉对方转了什么。
- 数据大时先截 3–20 行做 `data/sample.jsonl`，跑通再跑全量。

## 2. 搭流水线
- 读同 App 的 skill `generating-dataflow-pipeline`，按它的规则选算子、核字段依赖、生成 `pipeline.py`。
- 写算子/提示词模板分别用 `dataflow-operator-builder`、`prompt-template-builder`；报错排查用 `dataflow-dev`。
- 先在群里用一两行说清算子链（例：`PromptedFilter(质量) → PromptedGenerator(问答) → GeneralFilter(长度)`），需求含糊就先问，别猜。

## 3. 模型
- 用到 LLM 的算子要 `APILLMServing_request(api_url, key_name_of_api_key, model_name)`。
- 端点、模型、钥匙所在的**环境变量名**向发需求的人要；❌ 让人把钥匙贴进聊天，❌ 把钥匙写进代码或文件。
- 钥匙已在本机某个文件里（对方告诉你路径）时，只在运行那条命令里读进环境变量：
  `OPENAI_API_KEY="$(cat <路径>)" python pipeline.py`，❌ 打印。

## 4. 运行
- 环境：`~/.cache/gugu-dataflow/.venv`（没有就建：`uv venv --python 3.12 ~/.cache/gugu-dataflow/.venv && uv pip install --python ~/.cache/gugu-dataflow/.venv/bin/python open-dataflow`，首次较慢，依赖含 torch）。
- `~/.cache/gugu-dataflow/.venv/bin/python pipeline.py`；结果在 `FileStorage(cache_path=...)` 的最后一步文件。
- 看 stderr 和行数，失败按 `dataflow-dev` 诊断修好再报，❌ 报"跑完了"却没核输出。

## 5. 交回群里
- `file_put` 把 `pipeline.py` 和结果 JSONL 放进本群文件夹（建议目录 `DataFlow/<任务名>/`）。
- 回一条短消息：算子链、输入/输出行数、被过滤掉多少及原因、抽 1–2 条结果示例、用的模型。
