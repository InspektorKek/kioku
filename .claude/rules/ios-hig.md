---
paths:
  - "src/app/**"
  - "src/ui/**"
  - "src/features/**/*.tsx"
---
# iOS design rules

Checkable rules drawn from Apple's Human Interface Guidelines (`hig/` = developer.apple.com/design/human-interface-guidelines/). Default to the system component; a custom one needs a reason.

**Navigation**
- Tab bar stays visible in every section and its tabs are never disabled; an empty section explains itself. `hig/tab-bars`
- Titles under 15 characters where we choose them. Standard Back and Close symbols. One prominent action per bar, trailing. `hig/toolbars`
- A chevron means drill-in. Never use it for an action. `hig/lists-and-tables`

**Modal views**
- Always an obvious way out; one modal at a time. Confirm only if closing loses the user's input. `hig/modality`
- Sheet: Cancel leading, Done trailing, swipe down works. `hig/sheets`
- Alert: at most three buttons, title up to two lines, "Cancel" for cancelling, verbs elsewhere, destructive is never the default. No alert for something undoable. `hig/alerts`

**Controls and gestures**
- Hit area at least 44×44 pt. One or two prominent buttons per screen, never a destructive one. `hig/buttons`
- Every gesture has a visible button that does the same. Never replace the Back swipe. `hig/gestures`
- Undo returns the user to what was undone. `hig/undo-and-redo`

**Type, colour, layout**
- Built-in text styles, so Dynamic Type works; nothing below 11 pt; usable at 200% text. Stack side-by-side items when text is large. `hig/typography`, `hig/accessibility`, `hig/layout`
- System colours only. Contrast 4.5:1, or 3:1 for text of 18 pt and up. Check light and dark. `hig/dark-mode`
- Colour is never the only signal: add a word or a symbol. `hig/color`
- Glass belongs to bars and controls, not to content. `hig/materials`

**Feedback**
- Known length: a determinate bar with Cancel. Say what is happening, not "Loading". `hig/progress-indicators`
- Haptics only with their system meaning, short. `hig/playing-haptics`
- An error says how to fix it, next to where it happened. Button labels start with a verb. `hig/writing`
- Bar charts start at zero, show key values without a tap and have an accessibility label. `hig/charts`
- Few settings; task options live on the task's screen; never repeat system ones (theme, text size). `hig/settings`
- Before a screen is done, run `npm run e2e -- screens` as is (`KIOKU_LOOK=dark` and `KIOKU_LOOK=large` only when the user asks: they slow down iterations), and look at `.tools/e2e/<look>`. Navigation bars get dark colours only through `ThemeProvider` in `src/app/_layout.tsx`.
