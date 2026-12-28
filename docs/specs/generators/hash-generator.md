# Hash Generator Spec

## Goal

Generate local text or file digests and compare them to an optional known checksum. A match only verifies digest equality, not source identity, provenance, or authenticity.

## Route

/tools/hash-generator

## Inputs and actions

- Textarea: text input hashed automatically; empty text clears the result. Composition is completed before hashing.
- OR file picker: hash a file's bytes, including empty files, with Generate Hash. Maximum 64 MiB per file, rejected before reading because the underlying implementations buffer the whole file.
- Algorithm: MD5, SHA-1, SHA-256, SHA-512. Changing the algorithm invalidates all previous results; in file mode Generate Hash again.
- Expected checksum: one optional hexadecimal digest. Trim surrounding whitespace, normalize case; reject prefixes, internal whitespace, other characters and incorrect algorithm-specific lengths (32/40/64/128).
- Copy: copy the current completed digest. Clear resets input, output, comparison and pending computation. Changing comparison alone never recomputes the digest.

## Output and errors

- Read-only labelled hash, available only when computed for the current input and selected algorithm.
- Status: blank (no expected value), invalid expected, waiting for hash, matches, does not match. Text and color convey the verdict.
- Obsolete async completions must never change hash, error, copy feedback or busy state. Fixed messages for file size/read/hash/copy failure.

## Privacy and safety

No input, file or expected checksum is logged, sent to a server or persisted. MD5 and SHA-1 are legacy checksums, not security-critical integrity mechanisms. Prefer SHA-256/512, but a known checksum must come from a trusted independent source. None of the raw algorithms is suitable for password storage.

## Accessibility and metadata

Use input labels, pressed-state algorithm/mode buttons, disabled controls before hydration and live status text. Page title, description, registry and README advertise checksum comparison. Verify at narrow viewport.

## Tests

Known text vectors, all four expected hex lengths/validation and case/space normalization, empty file, oversized file rejected before read. Chromium verifies stale same-name replacement and algorithm switch, newer busy state, clearing pending results, IME, clipboard, comparison edits without rereads, no automatic requests after initial load, and 320px layout.
