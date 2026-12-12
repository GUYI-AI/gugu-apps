"""Text filters supplied by the App alongside open-dataflow's general text operators."""
import re

from dataflow.core import OperatorABC
from dataflow.utils.registry import OPERATOR_REGISTRY
from dataflow.utils.storage import DataFlowStorage


# Keep closing punctuation with the sentence. An ASCII period inside a number or URL is not a boundary.
_END = re.compile(r"""(?:[。！？!?]+|\.(?=\s|$|["'”’]))["'”’」』】）)]*|(?=\r|(?<!\r)\n)|\Z""")


def unique_sentences(text):
    if not isinstance(text, str):
        return text
    seen = set()
    kept = []
    start = 0
    for end in _END.finditer(text):
        part = text[start:end.end()]
        start = end.end()
        key = part.strip()
        if not key or key not in seen:
            kept.append(part)
            seen.add(key)
    return "".join(kept)


@OPERATOR_REGISTRY.register()
class RemoveRepeatSentenceFilter(OperatorABC):
    @staticmethod
    def get_desc(lang: str = "zh"):
        if lang == "zh":
            return ("每条记录内只保留相同句子的第一次出现，保留顺序和所有记录。按句末标点和换行分句，"
                    "比较时忽略句子两端的空白。input_key 指定文本列，output_key 留空时写回原列。不需要模型。")
        return ("Keep the first occurrence of each sentence within a record, preserving order and all rows. "
                "Split at sentence punctuation and line breaks. Ignore surrounding whitespace when comparing. "
                "Set input_key to the text field. Omit output_key to update it in place. No model required.")

    def run(self, storage: DataFlowStorage, input_key: str, output_key: str = None):
        rows = storage.read("dataframe")
        target = output_key or input_key
        rows[target] = rows[input_key].map(unique_sentences)
        storage.write(rows)
        return [target]
