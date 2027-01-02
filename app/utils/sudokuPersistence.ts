import {
  boardToString,
  isBoardComplete,
  isBoardValid,
  stringToBoard,
  type Board,
  type Difficulty,
} from './sudokuHelpers'

export const SUDOKU_STANDALONE_KEY = 'ps-sudoku-player'
export const SUDOKU_LINKED_KEY = 'ps-sudoku-player-linked'

export interface SudokuSavedGame {
  given: Board
  board: Board
  notes: string[][][]
  difficulty: Difficulty
  elapsed: number
  won: boolean
}

export function emptySudokuNotes(): string[][][] {
  return Array.from({ length: 9 }, () =>
    Array.from({ length: 9 }, () => Array(9).fill('')),
  )
}

export function parseLinkedSudoku(value: unknown): { key: string, given: Board } | null {
  // A link represents givens, never a player's editable progress.
  if (typeof value !== 'string' || !/^[0-9.]{81}$/.test(value)) return null
  const given = stringToBoard(value)
  if (!given || !isBoardValid(given)) return null
  return { key: boardToString(given), given }
}

function validBoard(value: unknown): value is Board {
  return Array.isArray(value) && value.length === 9 &&
    value.every(row => Array.isArray(row) && row.length === 9 &&
      row.every(cell => Number.isInteger(cell) && cell >= 0 && cell <= 9))
}

function validNotes(value: unknown): value is string[][][] {
  return Array.isArray(value) && value.length === 9 &&
    value.every(row => Array.isArray(row) && row.length === 9 &&
      row.every(cell => Array.isArray(cell) && cell.length === 9 &&
        cell.every((note, index) => note === '' || note === String(index + 1))))
}

export function decodeSudokuSave(raw: string | null, expectedKey?: string): SudokuSavedGame | null {
  // Both saves are small fixed-shape records. Ignore corrupted or oversized data.
  if (!raw || raw.length > 16_384) return null
  try {
    const saved = JSON.parse(raw)
    if (!saved || typeof saved !== 'object' ||
      !validBoard(saved.given) || !isBoardValid(saved.given) ||
      !validBoard(saved.board) || !validNotes(saved.notes)) return null
    if (expectedKey !== undefined && boardToString(saved.given) !== expectedKey) return null
    if (saved.given.some((row, r) => row.some((digit, c) => digit !== 0 && digit !== saved.board[r][c]))) return null
    const difficulty = saved.difficulty ?? 'medium'
    if (!['easy', 'medium', 'hard', 'expert'].includes(difficulty)) return null
    const elapsed = saved.elapsed ?? 0
    if (!Number.isSafeInteger(elapsed) || elapsed < 0) return null
    const won = saved.won ?? isBoardComplete(saved.board)
    if (typeof won !== 'boolean' || won !== isBoardComplete(saved.board)) return null
    return { given: saved.given, board: saved.board, notes: saved.notes, difficulty, elapsed, won }
  } catch {
    return null
  }
}
