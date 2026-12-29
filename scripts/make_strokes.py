#!/usr/bin/env python3
"""Makes src/data/strokes.json from KanjiVG (https://kanjivg.tagaini.net, CC BY-SA 3.0).

Usage: make_strokes.py kanjivg.xml.gz kanji.json
kanji.json (github.com/davidluzgouveia/kanji-data) only names the kanji in common use.
"""
import gzip, json, re, sys

source, kanji = sys.argv[1:]
common = {sign for sign, facts in json.load(open(kanji)).items() if (facts["grade"] or 9) <= 8 or facts["jlpt_new"]}
wanted = common | {chr(code) for code in range(0x3041, 0x30FD)}
number = re.compile(r"-?\d*\.\d+")
strokes = {}
for block in re.findall(r'<kanji id="kvg:kanji_(\w+)">(.*?)</kanji>', gzip.open(source, "rt", encoding="utf-8").read(), re.S):
    sign = chr(int(block[0], 16))
    if sign in wanted:
        # One decimal is a tenth of a percent of the sign.
        paths = [number.sub(lambda m: f"{float(m[0]):.1f}".removesuffix(".0"), path) for path in re.findall(r' d="([^"]+)"', block[1])]
        strokes[sign] = "|".join(re.sub(r"\s+", " ", path) for path in paths)
with open("src/data/strokes.json", "w", encoding="utf-8") as out:
    json.dump(strokes, out, ensure_ascii=False, separators=(",", ":"), sort_keys=True)
print(len(strokes), "signs; missing:", "".join(sorted(common - strokes.keys())))
