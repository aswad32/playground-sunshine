# Sunshine branding

Playground Sunshine uses a cheerful coding robot under a golden sun, balancing
playfulness with the existing bright, simple developer-tool layout.

- The small robot-and-sun mark is in `public/favicon.svg`, used in the site
  header and advertised in the document head. It pairs with visible
  Playground Sunshine text inside a single home link; its image is decorative
  (empty alt text). The matching `public/favicon.ico` contains 16, 32, 48 and 64
  px rasters from the same SVG, for browsers that prefer ICO. Update both
  files together when changing the mark.
- `public/sunshine-robot.svg` is the matching homepage-only illustration.
  It is decorative beside the visible heading and description. The artwork
  has intrinsic dimensions, uses local SVG shapes, and requires no scripts,
  fonts, animation, third-party assets or runtime dependency.
- The header keeps the current tool breadcrumb on wide screens and wraps it
  to a separate line on narrow screens; the full tool name stays visible.

The browser regression in `e2e/sunshine-branding.spec.ts` checks the home link,
local image decoding, both favicon declarations and the long breadcrumb at
320px with keyboard navigation. Review the SVG and ICO rendered at both 16
and 32px when updating the mark.
