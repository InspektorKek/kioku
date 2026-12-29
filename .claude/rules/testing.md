---
paths:
  - "tests/**"
  - ".maestro/**"
  - "src/ui/testIDs.ts"
---
# Testing

- `tests/core` runs in Node against real SQLite and decks exported by the official Anki library (`scripts/make_fixtures.py`). Do not mock the database.
- Test behaviour a user would notice. A test that repeats the implementation is worse than none.
- E2E selects by `id:` only. Text may be asserted, never tapped: wording changes, IDs do not.
- IDs live in `src/ui/testIDs.ts` as `screen.element`; a list row adds its key. A Jest test fails when a flow uses an ID that does not exist.
- A flow starts from `clearState` and does not depend on another flow. Wait for an element, never for time.
- A flaky flow is a bug: find the race, do not add a retry.
- SwiftUI traps, already handled in `kit.tsx`: static `Text` ignores `testID`, so it gets an `accessibilityIdentifier` modifier; an identifier on a container replaces those of its children unless `accessibilityElement('contain')` comes first.
- After a run, `.tools/e2e` holds screenshots and the element tree of each step.
- A real deck: `KIOKU_DECK=<file> npx jest realDeck` renders every card and writes `.tools/real-deck.json`; `KIOKU_DECK=<file> npm run e2e -- real-deck` imports it in the app. Decks stay in `.tools/decks`, never in the app or in git.
- iOS flips a switch only when the switch itself is tapped: add `point: 92%,50%` to the row's ID.
- Speed: `KIOKU_PERF=1 npx jest performance` measures the data layer with 30,000 cards and 200,000 reviews. Import and drawing are measured in a Release build.
