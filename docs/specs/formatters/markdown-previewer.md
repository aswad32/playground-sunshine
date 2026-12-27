# Markdown Previewer Spec

## Goal

Render Markdown source as formatted HTML in real time, so users can preview how their Markdown will look.

## Route

/tools/markdown-previewer

## Inputs

- Textarea: Markdown source
- Page loads with a short default Markdown sample pre-filled so the preview panel is not empty on first visit.

## Actions

- Preview is live / auto-updating (debounced)
- Copy HTML — copy sanitized rendered HTML source to clipboard. It retains safe image/resource URLs for use elsewhere; these may load when rendered in another app.
- Copy Markdown — copy the raw Markdown to clipboard
- Clear — reset input and output

## Output

Resource-free, sanitized preview displayed alongside or below the input. Image alt text is shown in an inert placeholder; embedded/media elements and arbitrary style/resource-loading attributes are excluded. Headings, code, lists, tables, links and other supported text markup remain visible. Links navigate on an intentional click. Task lists show checked/unchecked text markers.

## Error Handling

- Empty input shows an empty preview with a dashed-border placeholder prompt.
- Malformed Markdown should still render best-effort — do not show an error for render issues.

## Privacy

Runs fully in the browser. Markup is parsed in an inert template document, sanitized in place and kept detached for explicit HTML export. A separate allowlisted, resource-free representation alone reaches the live preview. Pasting Markdown or copying its output does not trigger image/media/embedded resource requests, regardless of URL origin. Explicit link clicks can navigate to other pages; copied HTML may request resources when rendered outside Sunshine. No new dependency or network service.

## Tests

- Headings render as correct HTML heading elements
- Bold and italic syntax renders correctly
- Code blocks render with correct formatting
- Links render as anchor elements
- Empty input shows empty preview
- Unit: sanitized clipboard representation preserves ordinary syntax and safe resource URLs; preview contains image placeholders, no active embeds/styles/resource-loading attributes, no active task controls.
- Chromium (synthetic intercepted URLs only): baseline reproduced Markdown image, raw image and srcset resource attempts. Regression observes no automatic external or synthetic same-origin resource requests during parse, sanitize, render and copy. Tests cover raw picture, SVG, CSS, media, prefetch, embed and active attributes, deliberate link navigation, exact Markdown copy and Clear.
