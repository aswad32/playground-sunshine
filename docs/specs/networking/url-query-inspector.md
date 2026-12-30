# URL Query Parameter Inspector Spec

## Goal
Inspect query name/value pairs without visiting or altering a URL.

## Route
/tools/url-query-inspector

## Category
Networking

## Icon
Link (existing iconMap entry)

## Inputs
- Absolute HTTP(S) URL, with explicit scheme and authority.
- Trim surrounding whitespace; encode literal interior spaces, controls and backslashes rather than relying on URL normalization.
- 100,000 UTF-16 code units; maximum 1,000 nonempty query segments.

## Actions
- Live inspect, Clear, Copy JSON (ordered array of name/value objects).

## Output
- Ordered numbered rows; explicit empty name/value indicators.
- No URL host, path, credentials or fragment in report.
- Valid queryless URL shows zero parameters. No copy when empty/invalid.

## Layout
- Responsive stacked input/result; fixed-layout wrapping table fits 320px.
- Empty, valid and invalid states; disabled controls until hydration.

## Behaviour
- Validate URL with native URL constructor, then split raw query before the fragment.
- Split on ampersands; ignore empty segments. Split each on its first equals sign; bare name maps to empty value, empty names allowed.
- Form-style plus maps to space; percent escapes decoded once with strict decodeURIComponent. Encoded delimiters are data, not separators. Preserve exact order and repeated names.
- No debounce, persistence, navigation or rewriting. Copy takes current report snapshot; edit/clear invalidate feedback.

## Error Handling
- Fixed human-readable messages for bounds, invalid URL, malformed percent escapes and invalid UTF-8. Malformed query rejects entire decoded report. No raw parse exception or partial output.

## Privacy
- Paste may contain sensitive values; warn before copy/share. Values rendered as inert text, never links.
- Entirely local; no fetch, tracking, URL parameters in the inspector route, uploads or storage.

## Accessibility
- Explicit textarea label, accessible region/table headings, empty value indicators, role alert/status and keyboard-operable Clear and Copy. Visible disabled controls until mounted.

## SEO
`URL Query Parameter Inspector - Playground Sunshine`; inspect ordered query parameters, including repeated names and decoded values, locally in your browser.

## Tool Metadata
`URL Query Parameter Inspector`, `/tools/url-query-inspector`, `Link`, Networking; tags url/query/parameters/networking/decoder.

## Utility Design
`app/utils/urlQueryInspector.ts`: pure `inspectQuery(input): QueryResult`, native URL and decodeURIComponent, no dependencies.

## Tests
- Ordered repeated keys, blank values/names, first equals, plus and percent escapes, Unicode, fragment exclusion and no query.
- Invalid URL, malformed escapes/UTF-8, input/pair limit.
- Browser clipboard current report, no input requests, malformed recovery and mobile route/width.

## Quality Checklist
- [x] Responsive layout and explicit empty/invalid/large states
- [x] Current copy, clear, fixed human-readable error messages
- [x] Browser-local processing, SEO, registry and existing icon
- [x] Utility and browser regressions
