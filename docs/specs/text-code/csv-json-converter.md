# CSV ↔ JSON Converter Spec

## Goal

Convert CSV data to JSON and JSON arrays to CSV, directly in the browser. Handles quoted fields, commas inside values, and common edge cases.

## Route

/tools/csv-json-converter

## Inputs

- Textarea: CSV or JSON input
- Toggle: conversion direction — CSV → JSON or JSON → CSV

## Actions

- Convert — run the conversion explicitly; editing input or changing direction clears the previous result and requires another conversion
- Copy — copy the output to clipboard
- Download — save the result as `.json` or `.csv` depending on output format
- Clear — reset input, output, errors and copy feedback
- Copy and Download are available only for the current successfully converted result. Clipboard errors are shown with a manual-copy fallback. Older pending clipboard feedback cannot affect a later result.

## Output

- Converted result in a read-only textarea
- For CSV → JSON: a formatted JSON array of objects, one object per row, keys from the header row
- For JSON → CSV: a CSV string with a header row containing the union of all object keys, in first-seen order

## Error Handling

- CSV → JSON:
  - The first record is the header. Valid one-column CSV with data rows is supported even when delimiter detection cannot choose a separator.
  - Short rows are intentionally padded with empty strings `""`; rows with more fields than the header are rejected rather than dropping their additional values.
  - Malformed or unterminated quoted fields and other fatal parser diagnostics reject the entire conversion. The message reports a data record or approximate parser record, not a physical line number, without echoing input content. No partial JSON, Copy or Download is available until the input is corrected and Convert is run again.
  - Empty input produces no output and no error.
- JSON → CSV:
  - If the input is not valid JSON, show: "This doesn't look like valid JSON. Make sure it's a JSON array of objects."
  - If the JSON is valid but not an array, show: "JSON → CSV conversion expects a JSON array of objects."
  - If the array is empty, show an empty CSV with no rows.
  - Every item in the array must be a non-null object (not an array or primitive). Otherwise, show an error with no partial output.
  - If every object is empty, show an error that the objects must contain at least one field.
  - Missing and null fields become empty cells; nested objects and arrays become compact JSON text in their cells. CSV does not preserve the original JSON types when converted back.

## Notes

- Use `papaparse` for CSV parsing (handles quoted fields, escaped commas, newlines in values) — it is the standard, well-maintained choice (~47 KB). Alternatively, consider a native implementation for simple CSVs.
- JSON serialization uses `JSON.stringify(data, null, 2)` for readable output.
- CSV output should quote fields that contain commas, quotes, or newlines.

## Accessibility and interaction

- Direction buttons expose their selected state; input and output have associated labels.
- Input and actions are disabled until hydration. During text composition, stale output is invalidated and Convert is disabled until the composition ends.
- Controls wrap on narrow mobile screens; result and error feedback remain local.

## Privacy

Runs fully in the browser. CSV and JSON data is never sent to a server.

## SEO

```
title: 'CSV ↔ JSON Converter - Playground Sunshine'
description: 'Convert CSV to JSON or JSON to CSV directly in your browser — free, private, handles quoted fields and complex values.'
```

## Tests

- Simple CSV with header row converts to correct JSON array
- JSON array of objects converts to correct CSV with header row
- All keys across rows become columns, including fields introduced by later objects; missing values stay empty
- Nested values are serialized to compact JSON and escaped correctly
- Non-object rows and arrays of empty objects show an error and no output
- CSV with quoted fields containing commas parses correctly
- CSV with missing fields in some rows fills with empty string; valid one-column input, quoted commas/newlines/escaped quotes and zero-prefixed strings are retained
- Extra fields and malformed quotes (including when Papa Parse returned partial rows) fail closed with generic record diagnostics and no export; corrected input can be converted and exported locally again
- Invalid JSON input shows error
- JSON input that is not an array shows error
- Empty input produces no output
- JSON → CSV → JSON round-trip preserves data for simple cases
- Browser: editing input or switching direction clears prior output, errors and export actions until Convert; download bytes, filename and MIME match the current mode; zero-prefixed CSV IDs stay strings
- Browser: clipboard failure, retry, delayed and competing copy attempts, clear, composition, hydration, 320px viewport, and no input network requests
