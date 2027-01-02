# Sudoku Player Spec

## Goal

A fully playable Sudoku game in the browser. Players can start a new game at a chosen difficulty, fill in numbers, get conflict feedback, use pencil marks, and check or reveal the solution.

## Route

/tools/sudoku-player

## Core Gameplay

### Board
- 9×9 grid divided into nine 3×3 subgrids
- Cells are either **given** (pre-filled, not editable, shown in darker text) or **empty** (player-editable)
- One cell is **selected** at a time; click or keyboard navigation (arrow keys) to move

### Input
- Click a cell to select it, then press a digit key (1–9) to fill it, or `Backspace`/`Delete` to clear it
- On-screen number pad (1–9 + Erase) for mobile users
- **Pencil mark mode** toggle: when active, digits are entered as small candidate notes in the cell rather than as a definitive value

### Conflict Highlighting
- Immediately highlight cells in red/orange if the entered number conflicts with another number in the same row, column, or 3×3 box
- Do not prevent the player from entering conflicting numbers — highlight only
- Highlight all cells that share the same value in the conflicting row/column/box

### Win State
- When all 81 cells are filled correctly (no conflicts), show a congratulations message
- Display elapsed time and difficulty
- Offer "Play again" and "New game" buttons

## Difficulty Levels

| Level | Givens (approx.) |
|---|---|
| Easy | 36–46 |
| Medium | 27–35 |
| Hard | 22–26 |
| Expert | 17–21 |

Puzzle generation is delegated to the **Sudoku Generator** utility (`utils/sudokuGenerator.ts`).

## Actions

- **New Game** — pick a difficulty and generate a fresh puzzle
- **Check** — highlight all incorrect cells (cells where player's value ≠ solution value)
- **Reveal solution** — fill in the full solution (with confirmation prompt)
- **Undo** — step back one move (maintain a move history stack)
- **Pencil mode toggle** — switch between definitive values and pencil marks
- **Erase** — clear the selected cell's value and pencil marks

## Timer

- Show elapsed time (MM:SS) while a puzzle is active
- Timer stops on win and resumes from the same elapsed time if the winning move is undone
- Undo during an unfinished game does not interrupt the timer
- A restored unfinished game resumes its saved elapsed time without counting time away from the page
- A restored completed game keeps its final time and does not restart

## State Persistence

- Keep exactly two browser-local saves: the existing standalone game and one linked puzzle, each with immutable givens, board, pencil marks, difficulty, elapsed time and completion.
- Generator → Play carries only givens in the URL. Reloading a matching linked puzzle restores its save (dots and zeroes normalize to the same puzzle identity). A different explicit link starts fresh in the single linked slot, never overwriting the standalone save. Older tabs with different givens do not replace the newer linked slot on timer ticks.
- New puzzle, difficulty changes and Play another while linked replace the linked save and update the URL to the new givens; reloading cannot reopen the previous puzzle. Standalone actions keep the standalone route and save.
- Invalid or conflicting links fall back to the standalone game without changing the linked slot. Validate saved data shape, givens, elapsed time, notes and completion; corrupt records start fresh. When storage is denied, the game remains playable in memory (progress cannot persist).
- Keep move history, selection and pencil mode in memory; they are not restored after reload.

## Layout

- Board fits the viewport without horizontal scrolling; cells retain a square layout, including at 320px.
- Number pad below the board on small screens, beside the board on larger screens
- Difficulty selector and timer in a header row above the board
- Action buttons (Check, Undo, Reveal) below the number pad

## Error Handling

- If puzzle generation fails for any reason, show a retry message and a "Try again" button
- Never show a puzzle with fewer than 17 givens (minimum for a unique solution)

## Privacy

Runs fully in the browser. No game data is sent anywhere.

## SEO

```
title: 'Sudoku Player - Playground Sunshine'
description: 'Play Sudoku directly in your browser — Easy, Medium, Hard, and Expert puzzles with conflict highlighting, pencil marks, and a timer.'
```

## Utility Dependencies

- `utils/sudokuGenerator.ts` — generate puzzles at a given difficulty
- `utils/sudokuSolver.ts` — validate and solve puzzles
- `utils/sudokuHelpers.ts` — shared types and pure board helpers (conflict detection, coordinate utilities)

## Tests

- Conflict detection correctly identifies row, column, and box conflicts
- No false conflict when a cell is empty
- Win detection triggers when all cells match the solution
- Win detection does not trigger when conflicts remain
- Move history undo restores previous cell value
- Pencil marks are stored and cleared independently of cell values

- Browser regression: unfinished game retains its board and resumes at one tick per second after reload
- Browser regression: completed game remains stopped after reload
- Browser regression: undoing the winning move resumes the clock, while ordinary undo does not interrupt it
- Actual Generator → Play regression: edits, pencil marks and elapsed time restore on the same URL; existing standalone save remains unchanged. Equivalent dot/zero link, different link, explicit restart/difficulty, completed timer, malformed storage, denied storage, 320px and older linked tab controls.
- Utility tests for normalized links and strict save validation. No new dependencies, network transfers, or unbounded save history.
