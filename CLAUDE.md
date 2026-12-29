# Kioku

Personal Japanese flashcard app: import an Anki deck, study it with FSRS. Expo SDK 59, React Native,
native iOS UI through `@expo/ui`. iOS first, Android must stay possible. UI language: English. No AI features for now (`docs/ai-research.md`).

## Commands

| Command | Use |
|---|---|
| `npm run verify` | Types, lint, tests in parallel. Seconds. Run after every change. |
| `npm start` | Metro. JS/TS changes appear without a build. |
| `npm run e2e -- <flow>` | One Maestro flow from `.maestro/`, by testID. No name = all flows. |
| `npm run build:ios` | Native build. Skips itself when native inputs did not change. |

## Cost rules

- Never build to check JS/TS. Order of proof: `verify` → Metro + one e2e flow → native build.
- Build only after a native library, `app.json`, `patches/` or `scripts/build-ios.sh` changed.
- Read elements by testID (`inspect`) before taking a screenshot. Screenshot only to judge looks.
- Long output goes to `.tools/*.log`; read the filtered errors, not the log.
- Do not poll background jobs and do not start a second copy of one.

## Architecture

Imports go one way; ESLint enforces it.

`src/app` (routes, no logic) → `src/features/<name>` → `src/services` (connects ports to implementations) → `src/data` (repositories) → `src/anki`, `src/courses` (content), `src/domain` (pure TypeScript).
`src/ui` is shared and knows none of them: `kit.tsx` is the only file that imports SwiftUI controls, `testIDs.ts` holds every ID.

Native code of our own: `modules/` (iCloud files, bridge to the widget), `targets/due-widget`, `plugins/` (adds the widget to the generated project). `ios/` is generated: never edit it.
Sync: `data/merge.ts` decides who wins, `services/sync.ts` moves the files. A new column that users change needs a rule there.

- **SOLID**: a module has one reason to change. Features receive repositories and platform services through interfaces, so tests use Node versions.
- **DRY**: one source for each fact: scheduling in `domain/scheduler`, day boundary in `domain/studyDay`, IDs in `ui/testIDs`. Merge code that changes together, not code that only looks alike.
- **KISS**: no abstraction before a second real use, no state library, no options nobody sets.
- **Libraries**: only maintained, widely used ones that ship a `Package.swift`. If a few dozen lines do the job, write them. iOS dependencies come through SwiftPM, not CocoaPods.

## Definition of done

1. `npm run verify` passes, and behaviour in `domain`, `anki` or `data` has a test that failed before the change.
2. Every interactive element has an ID from `src/ui/testIDs.ts`; a user-visible flow has a `.maestro` flow that passed.
3. For more than a small fix: `reviewer` agent ran; for a changed screen: `hig-reviewer` too.
4. The report names the commands that ran and what was not checked.

Area rules load from `.claude/rules/` by path. If you edit through the shell, read the matching rule yourself.
When compacting, keep: the current task, failing checks, decisions made, files changed.
