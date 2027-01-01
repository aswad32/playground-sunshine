# Unix Timestamp Converter Spec

## Goal

Convert Unix timestamps to human-readable dates and vice versa. Support seconds and milliseconds.

## Route

/tools/unix-timestamp-converter

## Inputs

- Number input: Unix timestamp (seconds or milliseconds)
- Toggle: seconds / milliseconds
- Optional named IANA timezone with browser-supported suggestions; compare the same known instant only
- Date-time input: human-readable date for reverse conversion

## Actions

- Convert timestamp → date — show UTC, local date/time and optional selected timezone with actual UTC offset
- Convert date → timestamp — show the Unix timestamp in seconds and milliseconds
- Use now — fill the timestamp input with the current Unix time in the active unit (seconds or milliseconds); button should have a clear aria-label ("Fill with current timestamp")
- Copy — copy the current result to clipboard; show selected timezone and offset when valid, no stale feedback on edits; invalid selected zone temporarily disables timestamp Copy
- Clear — reset inputs and output

## Output

- Timestamp → date: UTC date/time, local date/time, optional zone with explicit 24-hour clock (00:00, not 24:00), milliseconds when nonzero and actual UTC offset at that instant. DST follows browser Intl data. Reverse datetime-local remains interpreted in the browser’s local timezone, never in the selected comparison zone.
- Date → timestamp: Unix seconds and milliseconds

## Error Handling

- If the timestamp is not a valid number, show: "Please enter a valid number."
- If the date input is not a valid date, show: "Please enter a valid date."

## Privacy

Runs fully in the browser.

## Tests

- Known timestamp converts to correct UTC date
- Known date converts to correct timestamp
- Invalid timestamp shows error
- Milliseconds toggle correctly divides/multiplies
- KL midnight/year rollover; New York repeated 01:30 with distinct offsets; fractional milliseconds; non-hour offset; invalid timezone, timestamp, and range; browser current clipboard, privacy and 320px layout.
