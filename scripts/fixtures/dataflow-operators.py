"""Run with the Python environment installed by DataFlow's setup-runtime.sh."""
import json
import sys
import unittest
from itertools import product
from pathlib import Path
from unittest.mock import Mock

import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "sources/dataflow/backend"))
from app.gugu_policy import LLM_OPERATORS, OPERATORS
from app.services.operator_registry import OperatorRegistry
from app.operators.general_text.filter import collapse_adjacent_lines


class SentenceFilterTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.registry = OperatorRegistry()
        cls.name = "RemoveRepeatSentenceFilter"

    def test_catalog_and_parameters(self):
        self.assertEqual(set(self.registry.op_obj_map), set(OPERATORS))
        self.assertNotIn(self.name, LLM_OPERATORS)
        details = self.registry.get_op_details(self.name)
        self.assertEqual(details["type"], {"level_1": "general_text", "level_2": "filter"})
        self.assertEqual([p["name"] for p in details["parameter"]["run"]], ["storage", "input_key", "output_key"])
        self.assertIn(self.name, [op["name"] for op in self.registry.get_op_list("en")])

    def test_replay(self):
        path = Path(__file__).with_name("dataflow-sentences.jsonl")
        cases = [json.loads(line) for line in path.read_text(encoding="utf-8").splitlines()]
        self.assertEqual(len(cases), 1120)
        self.assertEqual(len({case["label"] for case in cases}), len(cases))
        # Historical targets include punctuation-based reductions. These are
        # the only inputs in the corpus that contain adjacent equal lines.
        line_folds = {"third/adjacent/repeat-pair", "third/mixed/mixed-crlf", "independent/initial/alone"}
        self.assertEqual({case["label"] for case in cases} & line_folds, line_folds)
        self.check_rows([(case["input"], case["expected"] if case["label"] in line_folds else case["input"])
                         for case in cases])

    def test_whole_line_runs_and_endings(self):
        rows = []
        for sep in ("\n", "\r\n", "\r"):
            rows.extend([
                (sep.join(["甲。乙。", "甲。乙。", "甲。乙。"]), "甲。乙。"),
                (sep.join(["A", "B", "B", "C", "C", ""]), sep.join(["A", "B", "C", ""])),
                (sep.join(["", "  one ", "  one ", ""]), sep.join(["", "  one ", ""])),
                (sep.join(["A", "", "A"]), sep.join(["A", "", "A"])),
            ])
        self.check_rows(rows + [("one\r\none\ntwo", "one\r\ntwo"), ("two\ntwo\r\ntwo", "two")])

    def test_blank_line_survives_mixed_endings_and_a_second_pass(self):
        rows = []
        for first, removed, blank in product(("\r", "\n", "\r\n"), repeat=3):
            if removed + blank == "\r\n":
                continue  # One line ending in the source, not an empty line.
            for tail in ("B", "A."):
                line = "A" if tail == "B" else "A."
                text = line + first + line + removed + blank + tail
                expected = line + first + ("\r\n" if first + blank == "\r\n" else blank) + tail
                with self.subTest(text=text):
                    result = collapse_adjacent_lines(text)
                    self.assertEqual(result.splitlines(), [line, "", tail])
                    self.assertEqual(collapse_adjacent_lines(result), result)
                rows.append((text, expected))
        self.assertEqual(len(rows), 48)
        self.check_rows(rows)

    def test_preserve_content_and_record_boundaries(self):
        inputs = [
            "甲。乙。甲。", "Stop! Stop!", "A\nB\nA", "A\n\n\nA", " \n \n", "A\n\t\nA",
            "A\n A\nA \nA\t", "Line\nline", "a\ná", "é\ne\u0301", "A\nA.", "A", "A",
            "1.苹果。2.苹果。", "请归档预算．pdf。请归档预算．csv。", "", 42, None,
        ]
        self.check_rows([(value, value) for value in inputs])

    def check_rows(self, rows):
        source, expected = map(list, zip(*rows))
        frame = pd.DataFrame({"id": range(len(rows)), "text": source, "meta": [f"row-{i}" for i in range(len(rows))]})
        for target, replace in (("clean", False), ("clean", True), (None, False)):
            with self.subTest(target=target, replace=replace):
                storage = Mock()
                original = frame.copy()
                if replace:
                    original["clean"] = "old"
                storage.read.return_value = original
                op = self.registry.op_obj_map[self.name]()
                self.assertEqual(op.run(storage, "text", target), [target or "text"])
                storage.write.assert_called_once()
                result = storage.write.call_args.args[0]
                wanted = frame.copy()
                wanted[target or "text"] = expected
                pd.testing.assert_frame_equal(result, wanted, check_exact=True)


if __name__ == "__main__":
    unittest.main()
