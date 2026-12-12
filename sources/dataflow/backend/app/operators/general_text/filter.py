"""Text filters supplied by the App alongside open-dataflow's general text operators."""
import re

from dataflow.core import OperatorABC
from dataflow.utils.registry import OPERATOR_REGISTRY
from dataflow.utils.storage import DataFlowStorage


# Protect tokens before examining individual punctuation marks. With a missing
# closing quote we cannot safely infer the end of the speech on this line.
_END = re.compile(
    r"""(?P<url>(?:https?://|www\.)[^\s<>"“”‘’「」『』]+)"""
    r"""|(?P<quote>“[^“”\r\n]*”|‘[^‘’\r\n]*’|「[^「」\r\n]*」|『[^『』\r\n]*』|"[^"\r\n]*"|(?<!\w)'[^'\r\n]*'(?!\w))"""
    r"""|(?P<unclosed>[“‘「『]|(?<!\w)["'](?=\S))[^\r\n]*"""
    r"|(?P<word>(?<![a-z])[a-z]{1,5})\.(?=[^\S\r\n])"
    r"""|(?P<stop>[。！？!?]+|(?<!\.)\.(?!\.))(?P<close>["'”’」』】）》)\]]*)"""
    r"|(?=\r|(?<!\r)\n)|\Z",
    re.IGNORECASE,
)
_ABBREVIATIONS = frozenset("mr mrs ms mx dr prof rev sr jr st gen col lt capt dept fig vol vs etc inc ltd ave".split())
_SPACES = re.compile(r"[^\S\r\n]*")
_REPEAT = re.compile(r"(?P<unit>\S.*?(?:\.(?=\s)|。|…))(?:\s*(?P=unit))+")


def _sentence_ends(text):
    first = _SPACES.match(text).end()
    for mark in _END.finditer(text):
        if mark["unclosed"]:
            continue
        end = mark.end()
        word = mark["word"]
        if word:
            # Short words inside a phrase can be unlisted abbreviations. A short
            # standalone sentence such as "One." still gets its own boundary.
            following = _SPACES.match(text, end).end()
            word_lower = word.lower()
            if len(word) == 1 or word_lower in _ABBREVIATIONS or not any(c in "aeiouy" for c in word_lower):
                continue
            if following < len(text) and (text[following].isdigit() or text[following].islower()):
                continue
            if mark.start() > first and word[0].isupper():
                continue
        if mark["url"] and text[end - 1] not in ".!?。！？":
            continue
        if mark["quote"] and text[end - 2] not in ".!?。！？…":
            continue
        if mark["quote"] or mark["close"]:
            # A speech tag still belongs to the quote. Only separate adjacent quotations.
            following = _SPACES.match(text, end).end()
            if following < len(text) and text[following] not in "\"'“‘「『\r\n":
                continue
        elif mark["stop"] and mark["stop"].isascii() and end < len(text) and not text[end].isspace():
            continue
        first = _SPACES.match(text, end).end()
        yield end


def _collapse_repeated_utterance(part):
    # A title or ellipsis may also end an utterance. Never discard a shared prefix:
    # the same complete unit must account for the entire span, including the last word.
    content = part.strip()
    if not content.endswith(("…", ".", "。")):
        return part
    repeated = _REPEAT.fullmatch(content)
    if not repeated:
        return part
    start = len(part) - len(part.lstrip())
    return part[:start] + repeated["unit"] + part[start + len(content):]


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
