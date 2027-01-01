[![CI](https://github.com/aswad32/playground-sunshine/actions/workflows/ci.yml/badge.svg)](https://github.com/aswad32/playground-sunshine/actions/workflows/ci.yml)
[![Release](https://github.com/aswad32/playground-sunshine/actions/workflows/release.yml/badge.svg)](https://github.com/aswad32/playground-sunshine/actions/workflows/release.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-yellow.svg)](LICENSE)

# Playground Sunshine ☀️

A collection of fast, free, privacy-friendly tools for developers and everyday users. Everything runs directly in your browser — no login, no server, no tracking.

A Core Tenant Labs community project.

---

## Features

- **Privacy-first** — all tools run client-side. Your data never leaves your browser.
- **No login required** — open a tool and start using it immediately.
- **Lightweight** — minimal dependencies, fast load times.
- **Mobile-friendly** — works on desktop and mobile.
- **Open source** — readable code, MIT licensed.

---

## Available Tools

### Formatters
| Tool | Description |
|---|---|
| [JSON Formatter / Validator](https://www.playground-sunshine.dev/tools/json-formatter) | Format, validate, and minify JSON |
| [JSON Lines Inspector](https://www.playground-sunshine.dev/tools/json-lines-inspector) | Check JSONL syntax, record counts and physical-line errors locally |
| [SQL Formatter](https://www.playground-sunshine.dev/tools/sql-formatter) | Beautify SQL with dialect support (MySQL, PostgreSQL, SQLite, T-SQL) |
| [Markdown Previewer](https://www.playground-sunshine.dev/tools/markdown-previewer) | Live Markdown → HTML preview with copy buttons |
| [YAML Formatter / Validator](https://www.playground-sunshine.dev/tools/yaml-formatter) | Format and validate YAML with error highlighting |
| [.env File Formatter](https://www.playground-sunshine.dev/tools/env-formatter) | Parse, sort, and clean up .env files |

### Encoders & Decoders
| Tool | Description |
|---|---|
| [Base64 Encoder / Decoder](https://www.playground-sunshine.dev/tools/base64) | Encode and decode UTF-8 text with standard Base64 or Base64URL |
| [URL Encoder / Decoder](https://www.playground-sunshine.dev/tools/url-encoder-decoder) | Percent-encode and decode URLs |
| [JWT Decoder](https://www.playground-sunshine.dev/tools/jwt-decoder) | Decode JWT header and payload without sending the token anywhere |
| [HTML Entity Encoder / Decoder](https://www.playground-sunshine.dev/tools/html-entity-encoder) | Encode special characters to HTML entities and back |
| [Number Base Converter](https://www.playground-sunshine.dev/tools/number-base-converter) | Convert numbers between binary, octal, decimal, and hexadecimal |

### Generators
| Tool | Description |
|---|---|
| [UUID / NanoID Generator](https://www.playground-sunshine.dev/tools/uuid-nanoid-generator) | Generate UUID v4 and NanoID values with custom alphabet/length |
| [Hash Generator](https://www.playground-sunshine.dev/tools/hash-generator) | MD5, SHA-1, SHA-256, SHA-512 hashes from text or files, with expected checksum comparison |
| [Fake Data Generator](https://www.playground-sunshine.dev/tools/fake-data-generator) | Realistic fake names, emails, addresses — JSON, CSV, or plain list |
| [QR Code Generator](https://www.playground-sunshine.dev/tools/qr-code-generator) | Turn any text or URL into a downloadable QR code |
| [Password Generator](https://www.playground-sunshine.dev/tools/password-generator) | Generate strong random passwords with configurable rules |

### Date & Time
| Tool | Description |
|---|---|
| [Unix Timestamp Converter](https://www.playground-sunshine.dev/tools/unix-timestamp-converter) | Convert timestamps ↔ dates, with UTC, local and optional named timezone comparison |
| [Cron Expression Builder](https://www.playground-sunshine.dev/tools/cron-builder) | Build cron expressions visually with live explanation and run preview |

### Text & Code
| Tool | Description |
|---|---|
| [Regex Tester](https://www.playground-sunshine.dev/tools/regex-tester) | Test regex patterns with live match highlighting and capture groups |
| [Text Diff Checker](https://www.playground-sunshine.dev/tools/text-diff-checker) | Compare two blocks of text line by line |
| [String Case Converter](https://www.playground-sunshine.dev/tools/string-case-converter) | Convert text between camelCase, snake_case, PascalCase, and more |
| [Text Line Toolkit](https://www.playground-sunshine.dev/tools/text-line-toolkit) | Trim, deduplicate, remove blanks, and sort plain-text lists |
| [Word & Character Counter](https://www.playground-sunshine.dev/tools/word-counter) | Count words, characters, sentences, and reading time |
| [CSV ↔ JSON Converter](https://www.playground-sunshine.dev/tools/csv-json-converter) | Convert CSV to JSON and JSON to CSV instantly |
| [JSON ↔ TOON Converter](https://www.playground-sunshine.dev/tools/json-toon-converter) | Convert between JSON and the TOON human-readable data format |

### Images
| Tool | Description |
|---|---|
| [Image Compressor / Resizer](https://www.playground-sunshine.dev/tools/image-compressor) | Compress and resize JPEG, PNG, and WebP images with before/after size |

### Colors
| Tool | Description |
|---|---|
| [Color Picker & Converter](https://www.playground-sunshine.dev/tools/color-converter) | Convert colors between HEX, RGB, HSL, and HSB |
| [Contrast Checker](https://www.playground-sunshine.dev/tools/contrast-checker) | Check WCAG AA and AAA color contrast ratios for accessible design |

### Games & Puzzles
| Tool | Description |
|---|---|
| [Sudoku Player](https://www.playground-sunshine.dev/tools/sudoku-player) | Play Sudoku in your browser — conflict highlighting, pencil marks, timer, and undo |
| [Sudoku Generator](https://www.playground-sunshine.dev/tools/sudoku-generator) | Generate unique-solution puzzles at Easy / Medium / Hard / Expert difficulty |
| [Sudoku Solver](https://www.playground-sunshine.dev/tools/sudoku-solver) | Paste an 81-char string or enter manually, solve instantly, detect no-solution or multi-solution puzzles |
| [Minesweeper](https://www.playground-sunshine.dev/tools/minesweeper) | Classic Minesweeper with three difficulty presets and a custom grid mode |
| [Wordle Clone](https://www.playground-sunshine.dev/tools/wordle) | Guess the 5-letter word in 6 tries — color-coded feedback and win/loss stats |
| [Nonogram / Picross](https://www.playground-sunshine.dev/tools/nonogram) | Solve pixel-art logic puzzles with row and column clue guides |

### Networking
| Tool | Description |
|---|---|
| [CIDR Calculator](https://www.playground-sunshine.dev/tools/cidr-calculator) | Calculate network address, broadcast, usable hosts, subnet mask, and more from any IPv4 CIDR block |
| [URL Query Parameter Inspector](https://www.playground-sunshine.dev/tools/url-query-inspector) | Inspect ordered, decoded query parameters without visiting the URL |
| [IPv6 CIDR Calculator](https://www.playground-sunshine.dev/tools/ipv6-cidr-calculator) | Calculate IPv6 network address, range, prefix details, address type, and reverse DNS zone from any IPv6 CIDR block |

---

## Tech Stack

- [Nuxt 4](https://nuxt.com) — Vue 3 framework
- [Vue 3](https://vuejs.org) — Composition API, `<script setup>`
- [TypeScript](https://www.typescriptlang.org)
- [Tailwind CSS](https://tailwindcss.com)
- [Lucide Vue](https://lucide.dev) — icons
- [Vitest](https://vitest.dev) — unit tests
- [Playwright](https://playwright.dev) — end-to-end tests
- [pnpm](https://pnpm.io) — package manager

---

## Getting Started

**Prerequisites:** Node.js 18+ and pnpm.

```bash
# Clone the repo
git clone https://github.com/aswad32/playground-sunshine.git
cd playground-sunshine

# Install dependencies
pnpm install

# Start the dev server
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Running Tests

```bash
# Run unit tests once
pnpm test

# Watch mode
pnpm test:watch

# Run Playwright end-to-end tests
pnpm test:e2e
```

Playwright tests use Chromium and require the dev server. When running locally, the server is reused if already running. In CI, it starts automatically.

---

## Building for Production

```bash
# Build
pnpm build

# Preview the production build locally
pnpm preview
```

---

## Project Structure

```
playground-sunshine/
├── app/
│   ├── assets/css/         # Tailwind entry point
│   ├── components/
│   │   ├── ui/             # Shared primitives (AppButton, AppCard…)
│   │   └── tools/          # Tool-specific sub-components
│   ├── composables/        # Reusable logic (useClipboard…)
│   ├── data/
│   │   └── tools.ts        # Tool metadata registry
│   ├── layouts/
│   │   └── default.vue     # Shared header + footer layout
│   ├── pages/
│   │   ├── index.vue       # Home — grouped tool directory
│   │   ├── privacy.vue     # Privacy Policy
│   │   ├── terms.vue       # Terms of Use
│   │   └── tools/          # One .vue file per tool
│   └── utils/              # Pure utility functions (no Vue reactivity)
├── docs/specs/             # Tool specs, organised by category
│   ├── formatters/
│   ├── encoders-decoders/
│   ├── generators/
│   ├── date-time/
│   ├── text-code/
│   ├── images/
│   ├── colors/
│   ├── games-puzzles/
│   ├── networking/
│   └── contributing.md     # Full contribution workflow
├── e2e/                    # Playwright end-to-end tests
├── tests/                  # Vitest unit tests (mirrors utils/)
├── public/                 # Static assets (favicon…)
└── nuxt.config.ts
```

---

## Contributing

See [docs/specs/contributing.md](docs/specs/contributing.md) for the full step-by-step workflow.

Quick summary:
1. Create a GitHub issue first.
2. Branch from `develop`: `git checkout -b feature/<N>-description`.
3. Implement: utility function → page → tests → `data/tools.ts` entry.
4. Run `pnpm test` and `pnpm test:e2e` — both must be green before committing.
5. Open a pull request against `develop`.

Keep changes focused — one tool per PR.

---

## Credits

Built by Aswad and maintained with help from Dot and Codex.

---

## License

MIT — see [LICENSE](LICENSE) for details.
