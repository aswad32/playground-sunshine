# Image Compressor / Resizer Spec

## Goal

Compress and optionally resize images in the browser to reduce file size. Show before/after file size comparison.

## Route

/tools/image-compressor

## Category

Images

## Icon

Image

## Inputs

- File upload: image file (JPEG, PNG, WebP)
- Range slider: quality (1–100, default 80)
- Optional: target width and/or height in pixels (maintain aspect ratio by default)
- Toggle: maintain aspect ratio

## Actions

- Compress / Resize — process the image in the browser
- Download — save the processed image
- Clear — reset inputs and output

## Output

- Preview of the compressed/resized image
- Original file size vs. compressed file size
- Dimensions before and after

## Layout

- Single-column responsive page with a file picker, wrapping resize controls, and action buttons.
- Output statistics use two columns on small screens and four on larger screens.
- Empty state shows the picker only; the action is disabled and reads "Processing…" during compression.

## Behaviour

- Compression starts only when the user selects Compress / Resize.
- Selecting a file or clearing the tool invalidates any previous compression, revokes old output URLs, and allows another compression immediately.
- Results, errors, and busy-state updates from superseded operations are ignored.
- Failed compression leaves no previous preview or Download action, and the current compression action becomes available again.

## Error Handling

- If the uploaded file is not a supported image format, show: "Please upload a JPEG, PNG, or WebP image."
- If the target dimensions are invalid (e.g. zero or negative), show: "Please enter valid dimensions."

- A failed browser decode or encode shows: "Unable to compress this image. Try another image or smaller dimensions."

## Privacy

Runs fully in the browser using Canvas and Blob APIs. Images are never uploaded to a server.

## Accessibility

- Compress / Resize, Download, and Clear use native buttons.
- The existing error area announces failures via `role="alert"` and `aria-live="polite"`.
- Processing state is communicated using button text and the disabled state, not color alone.

## SEO

- Title: Image Compressor / Resizer - Playground Sunshine
- Description: Compress and resize JPEG, PNG, and WebP images directly in your browser. See before/after file size — no server upload required.

## Tool Metadata (`app/data/tools.ts`)

- Name: Image Compressor / Resizer
- Route: `/tools/image-compressor`
- Description: Compress and resize JPEG, PNG, and WebP images in your browser. See before/after file size — no server upload.
- Tags: image, compressor, resizer, jpeg, png, webp
- Icon: Image
- Category: Images

## Utility Design

- `app/utils/imageCompressor.ts`: `compressImage(options: CompressOptions): Promise<CompressResult>`, plus MIME support and byte-formatting helpers.
- Browser Canvas and Blob APIs; no external dependencies.
- Validation errors are returned, while decoder/encoder rejections are caught by the page. Temporary utility object URLs are revoked in its finally block.

## Tests

- Compressing a JPEG produces a smaller file
- Resizing to a target width produces correct output dimensions
- Aspect ratio is maintained when only width is set
- Aspect ratio is maintained when only height is set
- Both width and height can be set independently when aspect ratio toggle is off
- Target dimension of 0 or negative shows validation error
- Unsupported file type shows error
- Before/after file sizes are displayed correctly

- Corrupt JPEG with supported MIME shows an accessible error, removes stale output, and permits a valid replacement download without reload (browser regression).
- A one-shot canvas encoding failure removes the previous output and permits retry (browser regression).
- Selecting another image or clearing while encoding prevents the obsolete result from overwriting the current output (browser regression).

## Quality Checklist

- [x] Responsive layout and explicit processing state
- [x] Unsupported files, invalid dimensions, and decode/encode failures have human-readable messages
- [x] Download and Clear actions remain available when appropriate
- [x] Image inputs remain local to the browser
- [x] SEO and tool metadata remain defined
- [x] Utility tests and recovery browser regressions cover the failure paths
