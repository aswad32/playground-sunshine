# JSON Formatter / Validator Spec

## Goal

Allow users to paste JSON, validate it, format it, and minify it directly in the browser.

## Route

/tools/json-formatter

## Inputs

- Textarea for raw JSON input
- File picker — browse and load a local `.json` file into the textarea

## Actions

- Format JSON
- Minify JSON
- Sort Keys (case-insensitive top-level member names only; nested member order and repeated names stay intact)
- Open File (loads a local `.json` file into the input and auto-formats)
- Clear
- Copy output
- Download output

## Output

- Formatted or minified JSON text in a read-only textarea
- Textarea shows a placeholder ("Formatted output will appear here") until an action is run
- Friendly error message if invalid — rendered with `aria-live="polite"` so screen readers announce it

## Lossless formatting policy

Format and Minify validate JSON syntax without converting numeric tokens to JavaScript numbers. Numeric spelling (including exponent notation, arbitrary precision, and negative zero), quoted string spelling, and all members (including duplicate names and `__proto__`) are preserved. Duplicate names are not resolved: downstream parsers may interpret them differently. Only syntax changes are permitted for the supported relaxed subset: quote identifier-style object member names and remove actual trailing commas in non-empty objects or arrays. Literal punctuation and escapes within strings are untouched. Other invalid syntax is rejected.

Sort Keys applies a stable, case-insensitive comparison of decoded **top-level** member names; nested objects and root arrays are unchanged. Repeated equivalent names retain their relative order.

Input is limited to 1,048,576 UTF-16 code units (4 MiB maximum file size, valid UTF-8), depth to 256 nested levels, and output to 8 Mi code units, so pathological nesting or pretty-print expansion fails without partial output. Input/file/sort edits clear prior results until Format or Minify is run again. Composition, hydration, asynchronous file/query and clipboard feedback cannot expose obsolete output. jq remains a separate transformation with its existing numeric semantics.

## Error Handling

If JSON parsing fails, show:

"This does not look like valid JSON. Check for missing quotes, commas, or brackets."

If the file cannot be read by the FileReader API, show:

"Could not read the file. Please try again."

## Privacy

This tool must run fully in the browser. Do not send JSON input to any API or server.

File loading uses the `FileReader` API and fatal UTF-8 decoding — files are read locally and never uploaded.

## Tests

- Formats valid compact JSON
- Minifies formatted JSON
- Shows error for invalid JSON
- Handles empty input
- Loads a `.json` file via file picker and auto-formats the content
- Shows error when FileReader fails to read a file
- Preserves numeric and string spelling, duplicate/special names, and stable top-level sort; malformed tokens and limits fail without partial output
- Actual Chromium checks current copy/download, local file, IME composition, error state, privacy and 320px layout

## Accessibility, metadata and quality

Existing Input/Output labels, action names and route metadata are retained. Errors and copy failures have live announcement roles; controls wait for hydration and export is unavailable without a current result. No new network/storage or dependency; tested with synthetic data only.
