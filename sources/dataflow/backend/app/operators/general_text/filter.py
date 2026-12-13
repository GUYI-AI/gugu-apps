"""Text filters supplied by the App alongside open-dataflow's general text operators."""
import re

from dataflow.core import OperatorABC
from dataflow.utils.registry import OPERATOR_REGISTRY
from dataflow.utils.storage import DataFlowStorage


def collapse_adjacent_lines(text):
    """Keep the first of consecutive identical non-blank lines within one cell."""
    if not isinstance(text, str):
        return text

    # Capture separators so a kept line retains its original line ending.
    parts = re.split(r"(\r\n|\n|\r)", text)
    kept = [parts[0]]
    previous = 0
    for index in range(2, len(parts), 2):
        line = parts[index]
        if line and not line.isspace() and line == parts[previous]:
            continue
        separator = parts[previous + 1]
        # A removed line can bring a bare CR next to an empty line's LF.
        # Keep the CR and encode just that empty line's ending as CRLF.
        if separator == "\n" and kept[-2:] == ["\r", ""]:
            separator = "\r\n"
        kept.extend((separator, line))
        previous = index
    return "".join(kept)


@OPERATOR_REGISTRY.register()
class RemoveRepeatSentenceFilter(OperatorABC):
    @staticmethod
    def get_desc(lang: str = "zh"):
        if lang == "zh":
            return ("一行一句。每条记录内，连续出现且逐字相同的非空行只保留第一行。"
                    "不按标点分句，不修剪空白。空白行原样保留并隔开两侧内容。不删除记录。"
                    "input_key 指定文本列，output_key 留空时写回原列。不需要模型。")
        return ("One sentence per line. Keep the first of adjacent identical non-blank lines in each record. "
                "Preserve whitespace and punctuation. Blank lines stay in place and separate runs. Keep all records. "
                "Set input_key to the text field. Omit output_key to update it in place. No model required.")

    def run(self, storage: DataFlowStorage, input_key: str, output_key: str = None):
        rows = storage.read("dataframe")
        target = output_key or input_key
        rows[target] = rows[input_key].map(collapse_adjacent_lines)
        storage.write(rows)
        return [target]
