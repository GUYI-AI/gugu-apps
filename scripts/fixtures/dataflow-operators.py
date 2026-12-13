"""Run with the Python environment installed by DataFlow's setup-runtime.sh."""
import json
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

    def test_full_sentence_replay(self):
        fixture = Path(__file__).with_name("dataflow-sentences.jsonl")
        cases = [json.loads(line) for line in fixture.read_text(encoding="utf-8").splitlines()]
        self.assertEqual(len(cases), 700)
        self.assertEqual(len({case["label"] for case in cases}), len(cases))
        self.check_rows([(case["input"], case["expected"]) for case in cases])

    def test_mixed_script_spacing_does_not_change_abbreviations(self):
        rows = []
        for title in ("Dr.", "Prof.", "A.", "J.J.", "e.g.", "U.S.", "Ph.", "Ch."):
            for gap in ("", " ", "\t", "\u00a0", "\u3000"):
                left = f"联系{title}{gap}张。"
                for right in (f"联系{title}{gap}王。", f"拜访{title}{gap}张。"):
                    rows.append((left + right, left + right))
                rows.append((left + left + "结束。", left + "结束。"))
        self.check_rows(rows)

    def test_closing_brackets_belong_to_the_whole_quote(self):
        self.check_rows([
            (unit + unit + "再见。", unit + "再见。")
            for unit in ("（她说：“好！”）", '(He said "OK!")', "【「请进。」】")
        ] + [(text, text) for text in ("（她说：“好！”）（他说：“好！”）", "（她说：“好！”）（她说：“再见！”）")])

    def test_inline_quotes_do_not_split_instructions(self):
        rows = []
        for title in ("（标题“确认？”）", "【「確認！」】", '("Confirm?")', "标题“确认？”"):
            left = f"在甲弹窗{title}“是”按钮下方标红。"
            other_target = f"在乙弹窗{title}“是”按钮下方标红。"
            other_action = f"在甲弹窗{title}“否”按钮下方标蓝。"
            for other in (other_target, other_action):
                rows.append((left + other, left + other))
            rows.append((left + left, left))
        self.check_rows(rows)

    def test_adjacent_labels_belong_to_the_instruction(self):
        rows = []
        for opening, closing in ("“”", "「」", "『』", "‘’", '""', "''"):
            quote = opening + "完成！" + closing
            next_quote = opening + "继续！" + closing
            rows.append((quote + next_quote + quote, quote + next_quote))
            title = opening + "确认？" + closing
            first = title + opening + "是" + closing + "按钮标红。"
            other = title + opening + "否" + closing + "按钮标蓝。"
            rows.extend([(first + other, first + other), (first + first, first)])
        self.check_rows(rows)

    def test_labels_and_email_addresses_stay_with_their_content(self):
        rows = []
        for unit in ("1.项目", "10． 项目", "sales@abc.甲.com", "张.同学@学校.example.org"):
            first, other = "甲：" + unit + "。", "乙：" + unit + "。"
            rows.extend([(first + other, first + other), (first + first, first)])
        for stop in ("．", "｡", "⋯", "⋯⋯"):
            rows.append(("继续" + stop + "继续" + stop, "继续" + stop))
        self.check_rows(rows)

    def test_fragment_boundaries(self):
        # Vary the initials, separators, sentence position and number of copies.
        rows = []
        for prefix in ("L. L.", "Ph. Ph.", "Ch. Ch.", "S. T. S. T.", "Dr. Dr.", "G.G.", "É. É.", "A.\tA."):
            name = prefix + " Rivera"
            line = name + " was here."
            rows.extend([
                (name, name),
                (prefix + "\n" + prefix, prefix + "\n" + prefix),
                ("Next! " + line, "Next! " + line),
                (line + " " + prefix + " Smith left.", line + " " + prefix + " Smith left."),
                (" ".join([line] * 3) + " Next!", line + " Next!"),
            ])
        self.check_rows(rows)

    def test_sentence_content_does_not_require_an_uppercase_start(self):
        self.check_rows([
            (unit + " " + unit + " " + unit + " Next!", unit + " Next!")
            for unit in ("go.", "all done.", "123 go.", "hello.", "Pick B.")
        ] + [
            (text, text) for text in ("We chose No. We chose No. 5.", "we said. we heard.")
        ])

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
        self.check_rows(rows)

    def test_ambiguous_boundaries_keep_distinct_sentences(self):
        originals = [
            "Dr. Li arrived. Prof. Li arrived.",
            "Dr. Li left. Dr. Wu stayed.",
            "请找 Dr. Li。请找 Dr. Wu。",
            "今天找 Dr. Li。明天找 Dr. Li。",
            "Use e.g. blue. Use e.g. red.",
            "Ask J. Doe. Ask J. Wu.",
            "The U.S. market rose. The U.S. market fell.",
            '"Go!" said Amy. "Go!" said Bob.',
            "“走！”他说。 “走！”她说。",
            '"Go! Run!" said Amy. "Go! Run!" said Bob.',
            "“走！快走！”他说。 “走！快走！”她说。",
            "「答案。是。」他说。「答案。否。」她说。",
            "I... agree. I... disagree.",
            "I… agree. I… disagree.",
            "等等……来了。等等……走了。",
            "See https://a.co?q=one. See https://a.co?q=two.",
            "See https://a.co/x!a. See https://a.co/x!b.",
            "值为 3.14。值为 3.15。",
            "The price is 2.75. The price is 2.85.",
        ]
        self.check_rows([(value, value) for value in originals])

    def test_complete_repeats(self):
        self.check_rows([
            ("等等……等等……", "等等……"),
            ("Wait… Wait…", "Wait…"),
            ("Wait... Wait...", "Wait..."),
            ("等…… 等…… 等……", "等……"),
            ("「OK.」「OK.」", "「OK.」"),
            ("“停……”“停……”", "“停……”"),
            ("Wait… Wait…  ", "Wait…  "),
            ("I'm here. I'm here.", "I'm here."),
            ('"Ready." "Ready."', '"Ready."'),
            ("Dr. Li left. Dr. Li left.", "Dr. Li left."),
            ("See https://a.co?q=one. See https://a.co?q=one.", "See https://a.co?q=one."),
            ("开始。OK! 开始。OK!", "开始。OK!"),
        ])

    def test_shared_prefixes_are_not_sentences(self):
        distinct = [
            "Visit Mt. Fuji. Visit Mt. Everest.",
            "Mt. Fuji. Mt. Everest.",
            "Blvd. Paris. Blvd. Lyon.",
            "选择 Mt. Fuji。选择 Mt. Everest。",
            "Turn on Maple Ave. north. Turn on Maple Ave. south.",
            "On Jan. 1 he arrived. On Jan. 2 she left.",
            "Meet at Elm Rd. east. Meet at Elm Rd. west.",
            "Take Oak Blvd. north. Take Oak Blvd. south.",
            "On Sept. 1 we left. On Sept. 2 we came.",
            "See chap. two. See chap. three.",
            "Visit mt. Fuji. Visit mt. Everest.",
            "她说“等等！别走。她说“等等！回来。",
            'She said "Wait! Come here. She said "Wait! Stay there.',
            "Open https://a.co/你好！甲. Open https://a.co/你好！乙.",
            "链接 https://a.co/a？一。链接 https://a.co/a？二。",
            "Select item A. Select item B.",
            "I agree with Dr. K. I disagree with Dr. K.",
            "One… Two… One…",
        ]
        self.check_rows([(value, value) for value in distinct])

    def test_complete_repeats_at_ambiguous_stops(self):
        rows = [
            "Select item A.",
            "We met at Acme Inc.",
            "I bought bread, eggs, etc.",
            "I agree with Dr. K.",
            "See https://a.co/u?q=x!a.",
            "Visit Mt. Fuji.",
        ]
        self.check_rows([(value + " " + value, value) for value in rows] + [
            ("查看 https://a.co/u?q=x!a。查看 https://a.co/u?q=x!a。", "查看 https://a.co/u?q=x!a。"),
            ("Here. There. Here.", "Here. There."),
            ("One. Two. One.", "One. Two."),
            ("Go. Stop. Go.", "Go. Stop."),
            ("甲。OK! 乙。OK!", "甲。OK! 乙。"),
            ("Select item A.  Select item A.  Select item A.", "Select item A."),
        ])

    def test_adjacent_units_leave_a_different_tail(self):
        rows = [
            ("", "Hello Bob.", " ", " Goodbye!"),
            ("Come here. ", "We met Kim.", " ", " We all left."),
            ("This morning we met. ", "I like Bob.", " ", " She likes Kim."),
            ("", "请查 https://example.org/a?q=test。", "", "完。"),
            ("请准备。", "查 https://a.co/a?b=1#x。", "", "结束。"),
            ("", "请看 https://a.co/帮助！", "", ""),
            ("", "查看 www.example.org！", "", ""),
            ("", "访问 https://a.co/p!q?item=x！", "", ""),
            ("", "Read https://example.org/a?q=x!a.", " ", " Continue!"),
            ("", "Pick B.", " ", " That is all."),
            ("", "Really…", " ", " Yes!"),
            ("前言。", "All clear.", " ", "后记。"),
            ("", "她说：“出发！”", "", "他同意了。"),
            ("", "“Ready? Yes!”", " ", " Thank you."),
        ]
        self.check_rows([(prefix + unit + sep + unit + tail, prefix + unit + tail)
                         for prefix, unit, sep, tail in rows])

    def test_incomplete_copies_are_not_repeats(self):
        distinct = [
            "打开 https://example.org/第一！甲。打开 https://example.org/第一！乙。",
            "看 https://a.co/甲！看 https://a.co/甲！乙。",
            "Read Chap. 1. Read Chap. 2.",
            "No. No. 5 was sold.",
            "Dr. Dr. Li",
            "Try 3. Try 3.14.",
            "Wait… Wait… maybe.",
            '“Go!” “Go!” said Bob.',
            "What? What?!",
            "“出发！出发！”",
            "“明白了！”甲说。“明白了！”乙说。",
            "她说“停！她说“停！再来",
        ]
        self.check_rows([(value, value) for value in distinct])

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
