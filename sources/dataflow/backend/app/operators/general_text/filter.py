"""Text filters supplied by the App alongside open-dataflow's general text operators."""
import re

from dataflow.core import OperatorABC
from dataflow.utils.registry import OPERATOR_REGISTRY
from dataflow.utils.storage import DataFlowStorage


# Consume quotes and abbreviations first so their internal punctuation cannot end a sentence.
_END = re.compile(
    r"""(?P<quote>“[^“”\r\n]*”|‘[^‘’\r\n]*’|「[^「」\r\n]*」|『[^『』\r\n]*』|"[^"\r\n]*"|(?<!\w)'[^'\r\n]*'(?!\w))"""
    r"|(?P<abbr>(?<![a-z])(?:[a-z]|mr|mrs|ms|mx|dr|prof|rev|sr|jr|st|gen|col|lt|capt|dept|no|fig|vol|vs|etc|inc|ltd)\.(?=\s))"
    r"""|(?P<stop>[。！？!?]+|(?<!\.)\.(?!\.))(?P<close>["'”’」』】）》)\]]*)"""
    r"|(?=\r|(?<!\r)\n)|\Z",
    re.IGNORECASE,
)
_SPACES = re.compile(r"[^\S\r\n]*")
_ELLIPSIS = re.compile(r"\.{3,}|…+")


def _sentence_ends(text):
    for mark in _END.finditer(text):
        if mark["abbr"]:
            continue
        end = mark.end()
        if mark["quote"] and mark["quote"][-2] not in ".!?。！？…":
            continue
        if mark["quote"] or mark["close"]:
            # A speech tag still belongs to the quote. Only separate adjacent quotations.
            following = _SPACES.match(text, end).end()
            if following < len(text) and text[following] not in "\"'“‘「『\r\n":
                continue
        elif mark["stop"] and mark["stop"].isascii() and end < len(text) and not text[end].isspace():
            # Decimal points, domains and URL query/path punctuation are inside a token.
            continue
        yield end


def _collapse_repeated_utterance(part):
    # An ellipsis can be a pause. Only shorten a span made entirely of identical utterances.
    content = part.rstrip()
    if not content.endswith(("…", "...")):
        return part
    pauses = _ELLIPSIS.finditer(content)
    start = next(pauses).end()
    first = content[:start]
    key = first.strip()
    for mark in pauses:
        if content[start:mark.end()].strip() != key:
            return part
        start = mark.end()
    return first + part[len(content):]


def unique_sentences(text):
    if not isinstance(text, str):
        return text
    seen = set()
    kept = []
    start = 0
    for end in _sentence_ends(text):
        part = _collapse_repeated_utterance(text[start:end])
        start = end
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
            return ("每条记录内只保留相同句子的第一次出现，保留顺序和所有记录。按句末标点和换行分句，边界不明确时保留原文。"
                    "比较时忽略句子两端的空白。input_key 指定文本列，output_key 留空时写回原列。不需要模型。")
        return ("Keep the first occurrence of each sentence within a record, preserving order and all rows. "
                "Split at sentence punctuation and line breaks. Keep ambiguous spans together. Ignore surrounding whitespace when comparing. "
                "Set input_key to the text field. Omit output_key to update it in place. No model required.")

    def run(self, storage: DataFlowStorage, input_key: str, output_key: str = None):
        rows = storage.read("dataframe")
        target = output_key or input_key
        rows[target] = rows[input_key].map(unique_sentences)
        storage.write(rows)
        return [target]
