"""Run with the Python environment installed by DataFlow's setup-runtime.sh."""
import sys
import unittest
from pathlib import Path
from unittest.mock import Mock

import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "sources/dataflow/backend"))
from app.gugu_policy import LLM_OPERATORS, OPERATORS
from app.services.operator_registry import OperatorRegistry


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

    def test_per_row_order_and_output_column(self):
        rows = [
            ("甲。乙。甲。", "甲。乙。"),
            ("乙。甲。", "乙。甲。"),
            ("Why?  OK! Why?", "Why?  OK!"),
            ("Pi is 3.14. Pi is 3.14.", "Pi is 3.14."),
            ("One\r\nTwo\r\nOne", "One\r\nTwo"),
            ("“再见！”“再见！”", "“再见！”"),
            ("Word. word. Word!", "Word. word. Word!"),
            ("", ""), (None, None),
        ]
        source, expected = map(list, zip(*rows))
        for target in ("clean", None):
            with self.subTest(target=target):
                storage = Mock()
                original = pd.DataFrame({"id": range(len(rows)), "text": source})
                storage.read.return_value = original
                op = self.registry.op_obj_map[self.name]()
                self.assertEqual(op.run(storage, "text", target), [target or "text"])
                storage.write.assert_called_once()
                result = storage.write.call_args.args[0]
                self.assertEqual(result["id"].tolist(), list(range(len(rows))))
                self.assertEqual(result[target or "text"].tolist(), expected)
                if target:
                    self.assertEqual(result["text"].tolist(), source)


if __name__ == "__main__":
    unittest.main()
