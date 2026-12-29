# JWT Decoder Spec

## Goal

Decode a JWT (JSON Web Token) and display its header, payload, and signature in a readable format. Decode UTF-8 JSON without corrupting Unicode. Show the unverified expiry claim clearly if present. Decode only — do not establish signature validity or authenticity.

## Route

/tools/jwt-decoder

## Inputs

- Textarea: raw JWT string (three dot-separated Base64url segments); input and Clear are disabled until mounted to avoid lost pre-hydration actions.

## Actions

- Decode — parse and display the header and payload
- Copy payload — copy decoded payload to clipboard
- Clear — reset input and output

## Output

- Header: decoded JSON object
- Payload: decoded JSON object with `exp` shown as a human-readable date/time if present
- Both header and payload must be non-null JSON objects, not arrays or scalars. Malformed UTF-8 is rejected.
- If the payload has no `exp` claim, show: "No expiry information in the decoded payload."
- If `exp` is not a finite number of seconds within the supported date range, show an invalid-claim warning, not an expiry date. A claim at or before the current time indicates expiration.
- Signature: raw value (not verified)
- Warning banner if the unverified expiry claim indicates expiration

## Error Handling

- If the input is not a valid JWT format, show: "This doesn't look like a valid JWT. Make sure it has three dot-separated parts."
- Do not claim the signature is verified.

## Privacy

Runs fully in the browser. The token is never sent to a server. Display a note warning users not to paste production secrets unless they trust the environment.

## Tests

- Valid JWT decodes header and payload correctly
- Expired token shows expiry warning
- Token with no `exp` claim shows "No expiry information in the decoded payload."
- Invalid format (fewer than 3 dot-separated parts) shows a helpful error message
- Invalid Base64url encoding in payload shows a helpful error message
- Empty input produces no output
- Multilingual UTF-8 (including emoji), malformed UTF-8, non-object header/payload, nonnumeric and out-of-range `exp`, and expiry-at-now boundary
- Chromium verifies Unicode display/copy, malformed-input recovery, no input-triggered network requests, and SSR controls remain disabled while client scripts are held before hydration.
