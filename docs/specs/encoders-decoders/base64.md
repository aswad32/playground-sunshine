# Base64 Encoder / Decoder Spec

## Goal
Encode UTF-8 text to standard Base64 or Base64URL and decode canonical encoded bytes back to UTF-8 text, directly in the browser.

## Route
/tools/base64

## Category and Icon
Encoders & Decoders; Binary (existing icon).

## Inputs
- Textarea for plain text or encoded text.
- Explicit Encode/Decode operation; default Encode.
- Explicit alphabet selector: standard (default, + and /) or Base64URL (- and _).

## Actions
- Convert live; Copy current output; Clear current input/output.
- Disable editing until hydration, suppress output during IME composition and invalidate copy feedback on input or option changes.

## Output
- Standard encoding emits canonical padded output; Base64URL encoding emits canonical unpadded output.
- Decoder accepts both padded and unpadded canonical representations in the selected alphabet.
- Preserve prior surrounding whitespace trim and embedded ASCII whitespace tolerance (space, tab, LF, CR, FF); other embedded whitespace rejected.
- Strictly reject invalid alphabet characters, misplaced/incorrect padding, invalid lengths and nonzero unused bits.
- Fatal UTF-8 decoding preserves a leading U+FEFF and literal U+FFFD. Valid canonical encoded bytes that are not UTF-8 get a distinct error; no lossy replacement or binary mode.
- Read-only output textarea; empty/invalid input gives empty result and unavailable Copy.

## Layout and Accessibility
Responsive controls, labels, alert/status, accessible toggle buttons, keyboard-friendly copy/clear, 320px layout.

## Error Handling
Invalid Base64 (alphabet/characters/padding/unused bits) and valid Base64 that is not UTF-8 are separate fixed messages; never display parser errors.

## Privacy
Entirely browser-local. No storage, uploads, requests or tracking; Base64 is encoding, not encryption. Warn users before copying or sharing.

## SEO
Base64 Encoder / Decoder - Playground Sunshine; UTF-8 text with standard Base64 or Base64URL.

## Tool Metadata
Existing Base64 Encoder / Decoder registry entry, refreshed description.

## Utility Design
Pure `encodeBase64(input, alphabet = 'standard')`, `decodeBase64(input, alphabet = 'standard')` in `app/utils/base64.ts`, UTF-8 TextEncoder/TextDecoder, atob/btoa; no dependencies.

## Tests
- Standard and URL alphabets; correct padding and omitted padding, canonical bits, malformed input, whitespace.
- Multilingual/emoji/literal replacement character and leading BOM, malformed UTF-8, empty input.
- Chromium current output/copy, mode switch, IME, clear, no input requests and mobile width.
