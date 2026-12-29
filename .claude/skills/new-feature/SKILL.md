---
name: new-feature
description: Steps for adding or changing a user-visible feature in Kioku, from the rule in the domain layer to a passing E2E flow. Use for any request like "add a screen", "let me do X in the app".
---
# New feature

1. **Decide what the user can do afterwards**, in one sentence. If proven apps (Anki, WaniKani) solve it, take the working idea, drop what serves only their history.
2. **Core first.** Put rules in `src/domain`, storage in `src/data`, with a failing test in `tests/core`. Then make it pass. `npx jest <file>` is enough here.
3. **IDs.** Add the new elements to `src/ui/testIDs.ts`.
4. **Screen.** Component in `src/features/<name>`, thin route in `src/app`. Use `@expo/ui` components. Cover empty, loading, error and long-text states.
5. **`npm run verify`.**
6. **Flow.** Add or extend `.maestro/<name>.yaml`, run only it: `npm run e2e -- <name>`. No native build unless a native input changed.
7. **Look once**: one screenshot in the normal look.
8. **Review** with `reviewer` and, for a screen, `hig-reviewer`, in parallel. Fix what is real, then repeat step 5 and the flow.
9. **Report** what works, the commands that proved it and what was not checked.
