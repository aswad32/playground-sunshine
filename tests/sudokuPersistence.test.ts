import { describe, expect, it } from 'vitest'
import { boardToString, emptyBoard } from '../app/utils/sudokuHelpers'
import { decodeSudokuSave, emptySudokuNotes, parseLinkedSudoku } from '../app/utils/sudokuPersistence'

const givens = '034678912672195348198342567859761423426853791713924856961537284287419635345286179'
const linked = parseLinkedSudoku(givens)!
function game() {
  return { given: linked.given.map(row => [...row]), board: linked.given.map(row => [...row]),
    notes: emptySudokuNotes(), difficulty: 'easy', elapsed: 12, won: false }
}

describe('Sudoku linked save validation', () => {
  it('normalizes dots and retains the original givens as the identity', () => {
    expect(parseLinkedSudoku(givens.replace('0', '.'))?.key).toBe(givens)
    const saved = game()
    saved.board[0][0] = 2 // incorrect editable value is legal progress
    saved.notes[0][0][4] = '5'
    expect(decodeSudokuSave(JSON.stringify(saved), givens)).toEqual(saved)
  })
  it.each([null, [], '123', 'x'.repeat(81), '1'.repeat(81), givens + '0'])('rejects invalid link %s', value => {
    expect(parseLinkedSudoku(value)).toBeNull()
  })
  it('restores only the matching puzzle, and keeps legacy standalone saves usable', () => {
    const saved = game()
    expect(decodeSudokuSave(JSON.stringify(saved), '0' + givens.slice(1, -1) + '0')).toBeNull()
    expect(decodeSudokuSave(JSON.stringify(saved))).toEqual(saved)
    const { difficulty, elapsed, won, ...legacy } = saved
    expect(decodeSudokuSave(JSON.stringify(legacy))).toEqual({ ...legacy, difficulty: 'medium', elapsed: 0, won: false })
  })
  it('keeps valid win state and final elapsed time', () => {
    const saved = game()
    saved.board[0][0] = 5
    saved.won = true
    expect(decodeSudokuSave(JSON.stringify(saved), givens)).toEqual(saved)
  })
  it('rejects corrupt shape, immutable-given changes, invalid metadata and oversized data', () => {
    const saved = game()
    const altered = game()
    altered.board[0][1] = 0
    const invalidNote = emptySudokuNotes()
    invalidNote[0][0][4] = '6'
    for (const value of [
      null, {}, { ...saved, given: [] }, { ...saved, board: [] }, { ...saved, notes: [] },
      altered, { ...saved, notes: invalidNote }, { ...saved, elapsed: -1 },
      { ...saved, elapsed: 3.5 }, { ...saved, difficulty: 'impossible' },
      { ...saved, won: true }, { ...saved, board: emptyBoard() },
    ]) expect(decodeSudokuSave(JSON.stringify(value))).toBeNull()
    expect(decodeSudokuSave('x'.repeat(16_385))).toBeNull()
    expect(decodeSudokuSave('{')).toBeNull()
    expect(boardToString(saved.given)).toBe(givens)
  })
})
