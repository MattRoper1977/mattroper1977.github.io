#!/usr/bin/env python3
"""Controls for the public-words step in tools/build_mbm_search_index.py.

The index builder writes every shown field already mapped and stops on a
listed name. These controls prove both halves with made-up words, so no real
name is spelled here, and then read the committed index:

  1. a planted name in a description is mapped away, and a blank value takes
     its space with it;
  2. a planted name in a lower-case keyword is mapped (the page mapper skips
     lower-case text, the builder must not);
  3. keywords keep school pathway words; shown text gets the public ones;
  4. ids, routes, images and pathway values are left exactly as they were;
  5. a mapper that fails to map makes the build stop (the fail path is live);
  6. the committed index has no listed name in any field the builder maps.

Exit 0 when every control holds.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

import build_mbm_search_index as b  # noqa: E402
from check_public_words import Mapper, key  # noqa: E402

PLANT = "Qzvorth"          # made up; not a real word or name
PLANT_TWO = "Plimmox Board"  # made up two-word name with a value


def planted_mapper() -> Mapper:
    rules = json.loads(json.dumps(b.PUBLIC_WORDS.rules))
    rules["names"] = dict(rules["names"])
    rules["names"][key([PLANT])] = ""
    rules["names"][key(PLANT_TWO.split())] = "the award"
    return Mapper(rules)


class Stuck(Mapper):
    """A mapper that maps nothing but still sees the planted name: the build
    must refuse its output rather than publish it."""

    def map(self, text):
        return text

    def names_map(self, text):
        return text

    def name_hits(self, text):
        return []

    def leaks(self, text):
        return ["listed name " + key([PLANT])] if PLANT in text else []


def main() -> int:
    m = planted_mapper()
    results = []

    def control(name, ok):
        results.append(ok)
        print(("ok    " if ok else "FAIL  ") + name)

    e = {
        "id": f"lesson-{PLANT.lower()}-build-w1",
        "sourceId": f"{PLANT}_BUILD_W1",
        "title": f"BUILD Science · {PLANT} unit",
        "description": f"Revision for the {PLANT} paper, then {PLANT_TWO} evidence.",
        "route": f"/Lessons/{PLANT}_BUILD/index.html",
        "pathway": ["BUILD", PLANT],
        "image": f"/assets/{PLANT.lower()}.svg",
        "keywords": [PLANT.lower(), "BUILD", f"{PLANT} BUILD", "Science"],
    }
    out = b.public_words(e, m)
    control("1 planted name mapped out of the description",
            PLANT not in out["description"] and "the award" in out["description"]
            and "  " not in out["description"])
    control("1 planted name mapped out of the title, pathway word made public",
            PLANT not in out["title"] and out["title"].startswith("BASE "))
    control("2 lower-case keyword mapped, empty keyword dropped",
            all(PLANT.lower() not in k.lower() for k in out["keywords"]) and "" not in out["keywords"])
    control("3 keywords keep the school pathway word", "BUILD" in out["keywords"])
    control("4 address and filter fields untouched",
            all(out[k] == e[k] for k in ("id", "sourceId", "route", "pathway", "image")))

    stuck = Stuck(m.rules)
    try:
        b.public_words({"id": "x", "title": "Science", "description": f"The {PLANT} paper."}, stuck)
        refused = False
    except SystemExit as exc:
        refused = "public words" in str(exc) and PLANT not in str(exc)
    control("5 an unmapped name stops the build without printing the name", refused)
    try:
        b.public_words({"id": "x", "title": "Science", "description": "The paper."}, stuck)
        clean = True
    except SystemExit:
        clean = False
    control("5 the same mapper passes clean text (the refusal is about the name)", clean)

    index = json.loads(b.INDEX.read_text(encoding="utf-8"))
    left = 0
    for entry in index["entries"]:
        for k, v in entry.items():
            if k in b.NOT_TEXT_KEYS:
                continue
            for s in (v if isinstance(v, list) else [v]):
                if isinstance(s, str):
                    left += sum(1 for x in b.PUBLIC_WORDS.leaks(s)
                                if k != "keywords" or not x.startswith("pathway word"))
    control(f"6 committed index: {left} listed name(s) left in mapped fields", left == 0)

    print(f"{sum(results)}/{len(results)} controls hold")
    return 0 if all(results) else 1


if __name__ == "__main__":
    sys.exit(main())
