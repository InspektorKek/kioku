# Backlog

Agreed to do later, in this order unless the user decides otherwise.

- AI features: see `ai-research.md`.

Decided against: Android (2026-12-28).

Known limits:
- From Anki come notes, tags, flags (any colour as one mark), progress and media. Deck options and filtered decks do not. A deck imported before tags were read gets them when it is imported again.
- LaTeX and MathJax show as their source.
- Sync: renaming or moving a deck stays on one device; settings stay on each device.
- JavaScript in decks does not run, on purpose: a deck is untrusted.
- Check for Updates works for decks that were imported from a GitHub link, not for files.
- Opus and WebM sounds play through WebKit. Ogg Vorbis does not (tested on iOS 27), so the app reads the word aloud. Vorbis inside WebM does play: a remuxer would be the way.
- Native recordings cover 387 of the 423 words of the kanji course. The other words, lone kanji readings and kana use the voice of iOS.
- Kanji drawings load from sonnakanji.com when a card opens (no copies in the app: their licence is unclear). If the site changes its addresses, cards fall back to emoji.
- The kanji course covers N5 and N4 (247 kanji). Its texts were written for this app.
- The WaniKani course covers all 60 levels from [wanikani-data](https://github.com/naqerl/wanikani-data): 503 radicals, 2,098 kanji, 7,060 vocabulary and 60 kana vocabulary. Its texts and mnemonics come from WaniKani (Tofugu), not from this app. The 18 radicals without a character use their dataset drawing inline, and the 249 radicals that have a WaniKani mnemonic illustration show it on the meaning card, looked up from the bundled drawing by subject id; the course ships as two assets, not as JavaScript; collocations are not used; a word shows its first two example sentences.
