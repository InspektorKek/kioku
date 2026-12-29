"""Creates tests/fixtures/progress.apkg, a deck exported with scheduling. Setup: see make_fixtures.py."""
import os, tempfile
from anki.collection import Collection, DeckIdLimit, ExportAnkiPackageOptions

OUT = os.path.join(os.path.dirname(__file__), "..", "tests", "fixtures", "progress.apkg")

with tempfile.TemporaryDirectory() as tmp:
    col = Collection(os.path.join(tmp, "c.anki2"))
    deck = col.decks.id("Progress")
    cards = {}
    for word in ("known", "new", "paused"):
        note = col.new_note(col.models.by_name("Basic"))
        note["Front"], note["Back"] = word, "meaning"
        col.add_note(note, deck)
        cards[word] = note.cards()[0]
    known = cards["known"]
    known.type = known.queue = 2
    known.due, known.ivl, known.factor, known.reps = col.sched.today + 10, 30, 2500, 5
    col.update_card(known)
    col.sched.suspend_cards([cards["paused"].id])
    col.export_anki_package(out_path=os.path.abspath(OUT), limit=DeckIdLimit(deck),
        options=ExportAnkiPackageOptions(with_scheduling=True, with_deck_configs=False, with_media=False, legacy=False))
    col.close()
