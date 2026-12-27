import { describe, it, expect } from 'vitest'
import { renderMarkdown } from '../app/utils/markdownPreviewer'

describe('renderMarkdown', () => {
  it('returns empty html and no error for empty input', () => {
    const result = renderMarkdown('')
    expect(result.html).toBe('')
    expect(result.error).toBeNull()
  })

  it('returns empty html and no error for whitespace-only input', () => {
    const result = renderMarkdown('   ')
    expect(result.html).toBe('')
    expect(result.error).toBeNull()
  })

  it('renders h1 heading', () => {
    const result = renderMarkdown('# Hello')
    expect(result.html).toContain('<h1')
    expect(result.html).toContain('Hello')
  })

  it('renders h2 heading', () => {
    const result = renderMarkdown('## Section')
    expect(result.html).toContain('<h2')
    expect(result.html).toContain('Section')
  })

  it('renders bold text', () => {
    const result = renderMarkdown('**bold text**')
    expect(result.html).toContain('<strong>')
    expect(result.html).toContain('bold text')
  })

  it('renders italic text', () => {
    const result = renderMarkdown('*italic text*')
    expect(result.html).toContain('<em>')
    expect(result.html).toContain('italic text')
  })

  it('renders inline code', () => {
    const result = renderMarkdown('Use `const` here')
    expect(result.html).toContain('<code>')
    expect(result.html).toContain('const')
  })

  it('renders fenced code blocks', () => {
    const result = renderMarkdown('```\nconst x = 1\n```')
    expect(result.html).toContain('<pre>')
    expect(result.html).toContain('<code>')
  })

  it('renders links as anchor elements', () => {
    const result = renderMarkdown('[Example](https://example.com)')
    expect(result.html).toContain('<a ')
    expect(result.html).toContain('href="https://example.com"')
    expect(result.html).toContain('Example')
  })

  it('renders unordered lists', () => {
    const result = renderMarkdown('- item one\n- item two')
    expect(result.html).toContain('<ul>')
    expect(result.html).toContain('<li>')
  })

  it('renders ordered lists', () => {
    const result = renderMarkdown('1. first\n2. second')
    expect(result.html).toContain('<ol>')
    expect(result.html).toContain('<li>')
  })

  it('renders blockquotes', () => {
    const result = renderMarkdown('> a quote')
    expect(result.html).toContain('<blockquote>')
  })
})

describe('resource-free preview', () => {
  it('preserves ordinary rendered Markdown in both representations', () => {
    const { html, previewHtml } = renderMarkdown('# Heading\n\n**bold** and `code`\n\n[Example](https://example.com)\n\n| A | B |\n|---|---|\n| one | two |')
    for (const output of [html, previewHtml]) {
      expect(output).toContain('<h1>Heading</h1>')
      expect(output).toContain('<strong>bold</strong>')
      expect(output).toContain('<code>code</code>')
      expect(output).toContain('href="https://example.com"')
      expect(output).toContain('<table>')
    }
    expect(previewHtml).toContain('rel="noreferrer noopener"')
  })

  it('keeps sanitized resource links in explicit HTML export but uses text placeholders in preview', () => {
    const result = renderMarkdown('![Alt text](https://probe.invalid/a.png)\n\n<img alt="Raw alt" srcset="https://probe.invalid/b.png 1x">')
    expect(result.html).toContain('src="https://probe.invalid/a.png"')
    expect(result.html).toContain('srcset="https://probe.invalid/b.png 1x"')
    expect(result.previewHtml).toContain('[Image: Alt text (not loaded)]')
    expect(result.previewHtml).toContain('[Image: Raw alt (not loaded)]')
    expect(result.previewHtml).not.toMatch(/<img|src=|srcset=|probe\.invalid/)
  })

  it('strips active resource elements and attributes while preserving sanitized links and content', () => {
    const { previewHtml } = renderMarkdown(
      '<div style="background:url(https://probe.invalid/style)" data-extra="a">Text</div>\n\n' +
      '<video poster="https://probe.invalid/poster"><source src="https://probe.invalid/movie"></video>\n\n' +
      '<svg><image href="https://probe.invalid/svg"></image></svg>\n\n' +
      '<input type="image" src="/__md-probe.png"><a href="https://example.com" ping="https://probe.invalid/ping" onclick="alert(1)">Link</a>\n\n' +
      '<a href="javascript:alert(1)">unsafe</a>'
    )
    expect(previewHtml).toContain('<div>Text</div>')
    expect(previewHtml).toContain('href="https://example.com"')
    expect(previewHtml).toContain('>unsafe</a>')
    expect(previewHtml).not.toMatch(/style=|data-extra|<video|<source|<svg|<image|<input|ping=|onclick|javascript:|probe\.invalid|__md-probe/)
  })

  it('uses plain task list status rather than activating user-supplied controls', () => {
    const { previewHtml } = renderMarkdown('- [x] Done\n- [ ] Open')
    expect(previewHtml).toContain('[x] Done')
    expect(previewHtml).toContain('[ ] Open')
    expect(previewHtml).not.toContain('<input')
  })

  it('does not create a preview for empty input', () => {
    expect(renderMarkdown(' ').previewHtml).toBe('')
  })
})
