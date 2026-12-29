# Text Line Toolkit Spec

## Goal
Clean up simple pasted lists locally, without altering the original or assuming a structured data format.

## Route
`/tools/text-line-toolkit`

## Category
Text & Code

## Icon
`ListChecks` (existing icon map entry).

## Inputs
Plain text, capped at 100,000 UTF-16 code units. Options independently default off: trim, remove blank lines, and exact deduplication. Sorting defaults to original order; ascending and descending lexical modes compare UTF-16 code units, not locale or natural number order.

## Actions
Live cleanup, Copy output, Clear (resets input and options).

## Output
Read-only current output and before/after physical line counts. Empty input is zero lines.

## Layout
Two text panels at large widths, stacked on mobile; responsive options and actions. Empty output is blank and Copy disabled.

## Behaviour
Order: trim edges, remove blank/whitespace-only lines, deduplicate case-sensitive exact matches preserving first occurrence, then sort. CRLF and lone CR normalize to LF. One terminal line break terminates the last line (no extra empty line). Retain terminal LF if the input ended in a line break or the final retained line is empty. If all lines disappear, output is empty. No debounce, stored input or query params. Original text stays untouched apart from native textarea newline normalization. Clipboard snapshots current output on click; obsolete copy feedback is ignored.

## Error Handling
Over-limit input has no output and a fixed explanatory message. Clipboard failure offers manual copying. No raw error text.

## Privacy
No storage, uploads, requests or new dependencies. Do not use this as a CSV, JSONL or code parser.

## Accessibility
Labeled textareas and controls, native keyboard inputs, status/alert announcements, accessible focus and disabled state. Responsive at 320px.

## SEO
Title: Text Line Toolkit - Playground Sunshine. Description: Trim, remove blank or duplicate lines, and sort plain-text lists locally in your browser.

## Tool Metadata (`app/data/tools.ts`)
- name: Text Line Toolkit
- route: /tools/text-line-toolkit
- description: Trim, remove blank or duplicate lines, and sort plain-text lists in your browser.
- tags: text, lines, list, trim, deduplicate, sort
- icon: ListChecks
- category: Text & Code

## Utility Design
`app/utils/textLineToolkit.ts`: `cleanLines(input, options)` returns `{output, before, after}` or `null` on limit violation; pure, no dependencies.

## Tests
Unit coverage for CRLF/CR, exact opt-in operations, combined order, whitespace, case, Unicode, sort, empty/trailing line semantics and length limit. Browser coverage for immediate copy, option/input updates, Clear, no requests, directory link, limit and 320px width.

## Quality Checklist
- [x] Responsive UI and labeled controls
- [x] Empty and oversized inputs handled
- [x] Copy and Clear
- [x] Fixed readable error messages
- [x] Local-only processing
- [x] SEO, registry, icon, README
- [x] Unit and browser regressions
