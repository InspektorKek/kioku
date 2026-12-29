"""Creates tests/fixtures/*.apkg with the official Anki library.

    python3 -m venv .tools/anki && .tools/anki/bin/pip install anki
    .tools/anki/bin/python scripts/make_fixtures.py
"""
import math, os, struct, tempfile, wave, zlib
from anki.collection import Collection, DeckIdLimit, ExportAnkiPackageOptions

OUT = os.path.join(os.path.dirname(__file__), "..", "tests", "fixtures")
WORDS = [("日本[にほん]", "Japan"), ("水[みず]", "water"), ("食[た]べる", "to eat"), ("新[あたら]しい", "new"), ("学生[がくせい]", "student")]


def tone(path):
    with wave.open(path, "wb") as f:
        f.setnchannels(1); f.setsampwidth(2); f.setframerate(8000)
        f.writeframes(b"".join(struct.pack("<h", int(9000 * math.sin(i / 3))) for i in range(2400)))


def png(path):
    chunk = lambda t, d: struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d))
    rows = b"".join(b"\0" + b"\xd0\x30\x30" * 24 for _ in range(24))
    with open(path, "wb") as f:
        f.write(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", 24, 24, 8, 2, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(rows)) + chunk(b"IEND", b""))


with tempfile.TemporaryDirectory() as tmp:
    col = Collection(os.path.join(tmp, "c.anki2"))
    tone(os.path.join(tmp, "tone.wav")); png(os.path.join(tmp, "図.png"))
    sound, image = col.media.add_file(os.path.join(tmp, "tone.wav")), col.media.add_file(os.path.join(tmp, "図.png"))

    m = col.models.new("Kioku Test Vocab")
    for name in ("Expression", "Meaning", "Audio", "Picture"):
        col.models.add_field(m, col.models.new_field(name))
    t = col.models.new_template("Recognition")
    t["qfmt"] = "<div class=jp>{{kanji:Expression}}</div>{{#Picture}}{{Picture}}{{/Picture}}"
    t["afmt"] = "<div class=jp>{{furigana:Expression}}</div><hr id=answer>{{Meaning}}{{Audio}}"
    col.models.add_template(m, t)
    m["css"] = ".card{font-size:22px;text-align:center}.jp{font-size:44px}"
    col.models.add(m)

    root = col.decks.id("Test Japanese")
    vocab, cloze = col.decks.id("Test Japanese::Vocab"), col.decks.id("Test Japanese::Cloze")
    for i, (word, meaning) in enumerate(WORDS):
        n = col.new_note(m)
        n["Expression"], n["Meaning"], n["Audio"] = word, meaning, f"[sound:{sound}]"
        if i == 0: n["Picture"] = f'<img src="{image}">'
        col.add_note(n, vocab)
    n = col.new_note(col.models.by_name("Cloze"))
    n["Text"] = "{{c1::私::I}}は{{c2::学生}}です"
    col.add_note(n, cloze)

    os.makedirs(OUT, exist_ok=True)
    for name, legacy in (("legacy", True), ("modern", False)):
        col.export_anki_package(out_path=os.path.abspath(os.path.join(OUT, f"{name}.apkg")), limit=DeckIdLimit(root),
            options=ExportAnkiPackageOptions(with_scheduling=False, with_deck_configs=False, with_media=True, legacy=legacy))
    col.close()
