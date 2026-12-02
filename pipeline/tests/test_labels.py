import json

from openbudget import config


def test_all_generated_labels_have_four_languages():
    labels = json.loads((config.GENERATED / "labels.json").read_text())

    def walk(node, path):
        if isinstance(node, dict) and "nl" in node and "fr" in node:
            for k in ("nl", "fr", "en", "de"):
                assert node.get(k), f"{path}: missing {k}"
        elif isinstance(node, dict):
            for k, v in node.items():
                walk(v, f"{path}/{k}")

    walk(labels, "")
    assert labels["cofog"]["GF07"]["de"] == "Gesundheitswesen"
