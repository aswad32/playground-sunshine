# JSON Lines Inspector Spec

## Goal

Inspect JSON Lines (JSONL / NDJSON) syntax and physical-line counts locally. Show parsed record kinds and optional first/last object keys, without retaining or reporting record values. This is not a dataset approval, a duplicate-key detector, schema validator or proof of training suitability.

## Route

`/tools/json-lines-inspector`

## Category

Formatters

## Icon

`ListChecks`

## Inputs

- Paste JSON Lines, or choose one UTF-8 file (`.jsonl`, `.ndjson`, `.json`, `.txt`).
- Maximum 1 MiB of UTF-8 input; check file size before reading. Reject leading BOM bytes or malformed UTF-8; fatal decoding preserves valid literal U+FFFD and other non-ASCII characters.
- Pasted strings reject leading U+FEFF but cannot establish original encoding.

## Actions

- Inspect the visible pasted text; file selection reads and inspects automatically.
- Copy a count/diagnostic summary, omitting keys, values and filenames.
- Clear input/results. Show/hide parsed object key names explicitly.

## Output

Physical line count, lines parsed as JSON, invalid line count, counts of each JSON kind; first and last parsed record line and kind. Optional object keys (up to 50 keys, each preview capped at 120 code units) are only rendered after explicit expansion. Up to 100 fixed diagnostics identify physical line numbers; totals cover all lines. Empty input has no records. No record values are shown.

## Layout

Input and output panels side by side on larger screens with stacked layout on small screens. Results have an empty state; reading/error messages use status or alert roles.

## Behaviour

Explicit inspection and automatic inspection of selected files. Invalidate results and collapse keys on edits, file selection, clear, including IME input; generation token prevents stale asynchronous reads and copy status. No persistence. Accept all JSON values including scalars/null, CRLF, escaped newline, optional final LF. Blank lines are invalid; a terminal LF does not introduce an extra record. Ordinary JSON.parse may collapse duplicate member names, so structure is parsed—not a lossless source representation.

## Error Handling

Use only fixed messages and physical line numbers, never native parser/decoder exception strings. Reject oversized, BOM and malformed UTF-8 files before parsing and clear stale results. File-level decoding errors do not claim line numbers or successful counts.

## Privacy

The input may be sensitive; everything runs locally. No network, uploads, logging, persistence or telemetry. Only explicit expansion renders parsed key names; summaries omit names, values and filenames. The editable input naturally displays the user's text.

## Accessibility

Input textarea/chooser accessible by label; native buttons keyboard-operable; disabled initial controls until mount, busy status while reading. Errors announced via alert; counts and copy feedback live; expansion exposes aria-expanded state. Text labels accompany colored count cards.

## SEO

```ts
useSeoMeta({
  title: 'JSON Lines Inspector - Playground Sunshine',
  description: 'Inspect JSON Lines (JSONL / NDJSON) syntax, record counts, invalid line numbers and parsed structure locally without uploading files.',
})
```

## Tool Metadata (`app/data/tools.ts`)

```ts
{
  name: 'JSON Lines Inspector',
  route: '/tools/json-lines-inspector',
  description: 'Check JSONL syntax, record counts, invalid line numbers and parsed structure locally.',
  tags: ['jsonl', 'ndjson', 'json', 'inspector', 'syntax'],
  icon: 'ListChecks',
  category: 'Formatters',
}
```

## Utility Design

`app/utils/jsonLinesInspector.ts`: `decodeJsonLines(bytes)`, `inspectJsonLines(text)`, `inspectionSummary(result)`; native TextDecoder, TextEncoder, JSON.parse. No dependencies. Bounded input, diagnostics and key previews; only first/last parsed structure retained; record data discarded. Default report contains no user-controlled strings.

## Tests

- Unit: blank/invalid lines, terminators, CRLF, scalars, marker privacy, record kinds, duplicates boundary, size and diagnostic limits, BOM/invalid UTF-8/valid replacement character.
- Browser: real chooser with malformed bytes/BOM/Unicode/oversize, no network, copied report no values or keys, explicit key rendering, stale file reads/edit/clear, 320px layout, keyboard directory navigation.

## Quality Checklist

- [x] Responsive layout and labelled controls
- [x] Empty, malformed, oversized and invalid encoding handled
- [x] Copy/clear and stale-result safety
- [x] Fixed diagnostics without input leakage
- [x] Sensitive inputs remain local
- [x] SEO, registry, icon and README updated
- [x] Core utility and browser regression tests included
