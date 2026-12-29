"""Creates tests/fixtures/occlusion.apkg: Image Occlusion, tags and a flag. Setup: see make_fixtures.py."""
import os, struct, tempfile, zlib
from anki.collection import Collection, DeckIdLimit, ExportAnkiPackageOptions

OUT = os.path.join(os.path.dirname(__file__), "..", "tests", "fixtures", "occlusion.apkg")
COLOURS = [(208, 48, 48), (48, 128, 208), (48, 160, 80), (230, 170, 40)]


def picture(path, width=600, height=400):
    """Four coloured quarters: it is easy to see what a mask hides."""
    chunk = lambda t, d: struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d))
    row = lambda y: b"\0" + b"".join(bytes(COLOURS[(y >= height // 2) * 2 + (x >= width // 2)]) for x in range(width))
    with open(path, "wb") as f:
        f.write(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", width, height, 8, 2, 0, 0, 0))
                + chunk(b"IDAT", zlib.compress(b"".join(row(y) for y in range(height)))) + chunk(b"IEND", b""))


def shapes(everything):
    hide = ":oi=1" if everything else ""
    return "<br>".join([
        "{{c1::image-occlusion:rect:left=.05:top=.05:width=.4:height=.4%s}}" % hide,
        "{{c2::image-occlusion:ellipse:left=.55:top=.05:rx=.2:ry=.2%s}}" % hide,
        "{{c3::image-occlusion:polygon:points=.1,.6 .4,.6 .25,.95%s}}" % hide,
    ])


with tempfile.TemporaryDirectory() as tmp:
    col = Collection(os.path.join(tmp, "c.anki2"))
    image = os.path.join(tmp, "quarters.png")
    picture(image)
    col.add_image_occlusion_notetype()
    kind = next(m for m in col.models.all() if "cclusion" in m["name"])
    deck = col.decks.id("Pictures")
    col.decks.select(deck)
    for header, everything in (("Hide all", True), ("Hide one", False)):
        col.add_image_occlusion_note(notetype_id=kind["id"], image_path=image, occlusions=shapes(everything),
                                     header=header, back_extra="The colours", tags=["shapes", "level::one"])
    basic = col.new_note(col.models.by_name("Basic"))
    basic["Front"], basic["Back"], basic.tags = "犬", "dog", ["animal", "JLPT::N5"]
    col.add_note(basic, deck)
    col.set_user_flag_for_cards(3, [basic.cards()[0].id])
    if os.environ.get("SHOW"):
        card = col.find_cards("tag:shapes")[0]
        print(kind["tmpls"][0]["qfmt"], "\n=====\n", kind["tmpls"][0]["afmt"], "\n=====\n", kind["css"])
        out = col.get_card(card).render_output()
        print("===== FRONT\n", out.question_text, "\n===== BACK\n", out.answer_text)
    for id in col.find_cards(""):
        col.set_deck([id], deck)
    col.export_anki_package(out_path=os.path.abspath(OUT), limit=DeckIdLimit(deck),
        options=ExportAnkiPackageOptions(with_scheduling=True, with_deck_configs=False, with_media=True, legacy=False))
    col.close()
