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
    r"|(?P<ellipsis>…+|\.{2,})"
    r"""|(?P<stop>[。！？!?]+|(?<!\.)\.(?!\.))(?P<close>["'”’」』】）》)\]]*)"""
    r"|(?=\r|(?<!\r)\n)|\Z",
    re.IGNORECASE,
)
_ABBREVIATIONS = frozenset("mr mrs ms mx dr prof rev sr jr st gen col lt capt dept fig vol vs etc inc ltd ave".split())
_SPACES = re.compile(r"[^\S\r\n]*")
_URL_PUNCTUATION = re.compile(r"[。！？]+")


def _stops(text):
    for mark in _END.finditer(text):
        if mark["unclosed"]:
            continue
        end = mark.end()
        if mark["url"]:
            # A full-width stop may be part of the path. Inside the token only
            # an exact repeat can confirm it, never a shared prefix alone.
            for stop in _URL_PUNCTUATION.finditer(text, mark.start(), end):
                if stop.end() < end:
                    yield mark, stop.end()
            if text[end - 1] not in ".!?。！？":
                continue
        if mark["quote"] and text[end - 2] not in ".!?。！？…":
            continue
        if mark["stop"] and mark["stop"].isascii() and not mark["close"] and end < len(text) and not text[end].isspace():
            continue
        yield mark, end


def _boundary(mark, first, end):
    text = mark.string
    if mark["ellipsis"] or end < mark.end():
        return False
    following = _SPACES.match(text, end).end()
    if mark["quote"] or mark["close"]:
        # A speech tag still belongs to the quote.
        return following == len(text) or text[following] in "\"'“‘「『\r\n"
    word = mark["word"]
    if not word:
        return True
    # Short words inside a phrase can be unlisted abbreviations.
    lower = word.lower()
    if len(word) == 1 or lower in _ABBREVIATIONS or not any(c in "aeiouy" for c in lower):
        return False
    if following < len(text) and (text[following].isdigit() or text[following].islower()):
        return False
    return mark.start() == first or not word[0].isupper()


def _repeat_end(mark, first, end):
    # Match complete copies from a sentence start, including their punctuation.
    # The text after the last copy is still needed to disambiguate its stop.
    text = mark.string
    size = end - first
    last = end
    while size > 0:
        pos = _SPACES.match(text, last).end()
        if pos + size > len(text) or text[pos] != text[first] or not text.startswith(text[first:end], pos):
            break
        last = pos + size

    if last == end or last == len(text):
        return last
    if not text[last].isspace():
        # A longer stop, a decimal, or a continuation of a URL is not a match.
        if text[last] in ".!?。！？…" or (mark["url"] and text[end - 1] in "！？"):
            return end
        if text[end - 1] in ".!?" and not "\u3400" <= text[last] <= "\u9fff":
            return end
    following = _SPACES.match(text, last).end()
    if following < len(text) and (mark["word"] or mark["ellipsis"] or mark["quote"]):
        if text[following].isdigit() or text[following].islower():
            return end
        if mark["word"] and mark.start() == first and mark["word"].lower() in _ABBREVIATIONS:
            return end
    return last


def _sentences(text):
    start = 0
    first = _SPACES.match(text).end()
    for mark, end in _stops(text):
        if end <= start:
            continue
        last = _repeat_end(mark, first, end)
        if last > end or _boundary(mark, first, end):
            yield text[start:end]
            start = last
            first = _SPACES.match(text, start).end()


def unique_sentences(text):
    if not isinstance(text, str):
        return text
    seen = set()
    kept = []
    for part in _sentences(text):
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
