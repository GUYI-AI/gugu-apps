"""Text filters supplied by the App alongside open-dataflow's general text operators."""
import re

from dataflow.core import OperatorABC
from dataflow.utils.registry import OPERATOR_REGISTRY
from dataflow.utils.storage import DataFlowStorage


# Protect tokens before examining individual punctuation marks. With a missing
# closing quote we cannot safely infer the end of the speech on this line.
_BRACKETS = r"】）》)\]"
_END = re.compile(
    r"""(?P<url>(?:https?://|www\.)[^\s<>"“”‘’「」『』]+)"""
    r"""|(?P<quote>“[^“”\r\n]*”|‘[^‘’\r\n]*’|「[^「」\r\n]*」|『[^『』\r\n]*』|"[^"\r\n]*"|(?<!\w)'[^'\r\n]*'(?!\w))""" rf"[{_BRACKETS}]*"
    r"""|(?P<unclosed>[“‘「『]|(?<!\w)["'](?=\S))[^\r\n]*"""
    r"|(?P<ellipsis>…+|\.{2,})"
    # Classify the word before a period independently of the next character.
    # Spacing and script affect whether a stop is possible, never what it ends.
    r"|(?P<stop>[。！？!?]+|(?P<word>(?<![a-z])[a-z]{1,5})?(?<!\.)\.(?!\.))"
    rf"""(?P<close>["'”’」』{_BRACKETS}]*)"""
    r"|(?=\r|(?<!\r)\n)|\Z",
    re.IGNORECASE,
)
# A lone letter, a short consonant cluster or a conventional abbreviation
# can introduce a name. Use the same vocabulary for internal and leading stops.
_ABBREVIATION = r"(?:[^\W\d_]|[b-df-hj-np-tv-xz]{2,5}|prof|rev|gen|col|capt|dept|fig|vol|etc|inc|ave)"
_ABBREVIATIONS = re.compile(rf"(?:{_ABBREVIATION}\.[^\S\r\n]*)+", re.IGNORECASE)
_SPACES = re.compile(r"[^\S\r\n]*")
_LEADING = re.compile(r"\s*")
_URL_PUNCTUATION = re.compile(r"[。！？]+")


def _stops(text):
    # Only complete tokens supply candidate stops. The outer scanner owns the
    # whole quote or URL, so a decimal or question mark inside it cannot split it.
    for mark in _END.finditer(text):
        if mark["unclosed"]:
            continue
        end = mark.end()
        if mark["url"]:
            for stop in _URL_PUNCTUATION.finditer(text, mark.start(), end):
                if stop.end() < end:
                    yield stop.end(), mark
            if text[end - 1] not in ".!?。！？":
                continue
        if mark["quote"] and mark["quote"][-2] not in ".!?。！？…":
            continue
        if mark["stop"] and mark["stop"].isascii() and not mark["close"] and end < len(text):
            if not text[end].isspace() and not "\u3400" <= text[end] <= "\u9fff":
                continue
        yield end, mark


def _continues(mark, end):
    # A speech tag, a label followed by its number, or a path suffix can
    # continue the last copy. Case alone never rules out two identical units.
    if mark["url"]:
        return end < mark.end() and mark.string[end - 1] in "！？"
    if not (mark["word"] or mark["quote"] or mark["ellipsis"]):
        return False
    following = _SPACES.match(mark.string, end).end()
    return following < len(mark.string) and (mark.string[following].isdigit() or mark.string[following].islower())


def _certain(mark, first, end):
    if mark["ellipsis"] or end < mark.end() or _continues(mark, end):
        return False
    if mark["quote"] or mark["close"]:
        # A speech tag still belongs to the quote.
        following = _SPACES.match(mark.string, end).end()
        return following == len(mark.string) or mark.string[following] in "\"'“‘「『\r\n"
    word = mark["word"]
    if not word:
        return True
    return not _ABBREVIATIONS.fullmatch(mark[0]) and (mark.start() == first or not word[0].isupper())


def _body_start(text, first):
    # Initials and titles introduce a sentence but cannot constitute one.
    prefix = _ABBREVIATIONS.match(text, first)
    return prefix.end() if prefix else first


def _adjacent(text, stops, first, end, previous):
    # Each copy needs its own stop. The last one must also end cleanly.
    # It never discards text. The same per-record comparison handles all spans.
    following = _SPACES.match(text, end).end()
    other_end = following + end - first
    if other_end in stops and text.startswith(text[first:end], following):
        return True
    return (previous is not None and end - first == len(previous)
            and text.startswith(previous, first) and not _continues(stops[end], end))


def _sentences(text):
    stops = dict(_stops(text))
    start = 0
    first = _LEADING.match(text).end()
    body = _body_start(text, first)
    previous = None
    for end, mark in stops.items():
        if end <= start:
            continue
        if end <= body:
            if end < len(text) and text[end] not in "\r\n":
                continue
            key = None  # Pass a line of fragments through without indexing it.
        else:
            if not _certain(mark, first, end) and not _adjacent(text, stops, first, end, previous):
                continue
            key = text[first:end].rstrip()
        yield text[start:end], key
        previous = key
        start = end
        if start > first:
            first = _LEADING.match(text, start).end()
            body = _body_start(text, first)


def unique_sentences(text):
    if not isinstance(text, str):
        return text
    seen = set()
    kept = []
    for part, key in _sentences(text):
        if key:
            if key in seen:
                continue
            seen.add(key)
        kept.append(part)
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
