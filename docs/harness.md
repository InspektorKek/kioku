# How the harness works and why

| Part | Job | Loaded |
|---|---|---|
| `CLAUDE.md` | Commands, boundaries, definition of done | Always, so it stays short |
| `.claude/rules/` | Concurrency, iOS design, testing, native | When a matching file is touched |
| `.claude/skills/` | Step-by-step procedures | When the task calls for one |
| `.claude/agents/` | Review with fresh eyes, noisy E2E runs | On request |
| ESLint, tests, scripts | Rules that must not depend on memory | On `verify` |

## Decisions and sources

- **Short permanent context, details by path.** Long instruction files are followed less well. [Claude Code: memory](https://code.claude.com/docs/en/memory)
- **Write only what the code does not show.** [Claude Code: best practices](https://code.claude.com/docs/en/best-practices)
- **Enforce by machine, and let the error say how to fix it.** Layers, testIDs and colours are lint rules with instructions in the message. [OpenAI: harness engineering](https://openai.com/index/harness-engineering/)
- **The agent checks its own work as a user would.** Unit tests miss end-to-end failures, so flows run against the real app by accessibility ID. [Anthropic: long-running agents](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents)
- **The reviewer did not write the code**, cannot edit it, and is told to skip style. [Claude Code: subagents](https://code.claude.com/docs/en/sub-agents)
- **Noisy work runs apart, simple work on a small model.** [Claude Code: costs](https://code.claude.com/docs/en/costs)
- **Tests alone do not prove behaviour**, above all tests written by the same agent. Import fixtures therefore come from the official Anki library. [Fowler: harness engineering](https://martinfowler.com/articles/exploring-gen-ai/harness-engineering.html)
- **Builds are rationed by a script.** `build:ios` compares a fingerprint of native inputs and skips an unnecessary build.

No hooks yet: lint and `verify` cover the current rules. Add one when a rule is broken twice despite them.
Design rules: [Apple HIG](https://developer.apple.com/design/human-interface-guidelines/), condensed in `.claude/rules/ios-hig.md`.
