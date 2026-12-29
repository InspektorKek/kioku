# Kioku

A personal iOS app for learning Japanese: import an Anki deck and study it with FSRS, or take the built-in kana, kanji and WaniKani courses.
Expo SDK 59, React Native, native iOS controls through `@expo/ui`.

## Run

Needs the Node version from `.node-version` and Xcode.

```bash
npm install
npm run build:ios
npm start
```

`npm run verify` runs types, lint and tests. More: [CLAUDE.md](CLAUDE.md), [docs/harness.md](docs/harness.md), [docs/backlog.md](docs/backlog.md).

To build for your own device, change `appleTeamId` and the identifiers in `app.json`, and the team in `scripts/ExportOptions.plist`.

## Third-party content

These files keep their own licences; `LICENSE` does not cover them.

| Files | Source | Licence | Changes |
|---|---|---|---|
| `assets/words/` | [Recordings by Tofugu and WaniKani](https://github.com/tofugu/japanese-vocabulary-pronunciation-audio) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | Equal loudness, silence cut, AAC |
| `src/data/kanaPictures.json`, `design/mnemonics/` | [Japanese Kana Mnemonic Chart](https://commons.wikimedia.org/wiki/File:Japanese_Kana_Mnemonic_Chart.png) by B. Domangue, illustrations by LeafPiece | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | Cut out, made smaller, coloured |
| `src/data/strokes.json` | [KanjiVG](https://kanjivg.tagaini.net) © Ulrich Apel | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) | Paths only, rounded |
| `assets/wanikani/` (made by `scripts/build-wanikani.mjs` from wanikani-data commit `67323b73d072a010350be3b0d8c6ac236ac763b5`) | [wanikani-data](https://github.com/naqerl/wanikani-data), from [WaniKani](https://www.wanikani.com) by Tofugu | No open licence: the texts, readings, mnemonics and illustrations are © Tofugu LLC. The dataset repository has no licence file. Redistribution needs Tofugu's permission. | Trimmed to card fields; markup made safe HTML; two example sentences per word; the course text and the 18 radical drawings and 249 radical mnemonic illustrations are two asset files |

Kanji drawings belong to [SonnaKanji](https://www.sonnakanji.com). They are not in this repository; the app loads them from the site.

Kioku is not affiliated with Anki, WaniKani, Tofugu or SonnaKanji.
