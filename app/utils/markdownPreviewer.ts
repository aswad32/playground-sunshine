import { marked } from 'marked'
import DOMPurify from 'dompurify'

export interface RenderResult {
  // Sanitized HTML for an explicit clipboard export, never inserted in the page.
  html: string
  // Resource-free markup for the live, local preview.
  previewHtml: string
  error: string | null
}

const PREVIEW_TAGS = [
  'div', 'span', 'p', 'br', 'hr', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'strong', 'em', 'b', 'i', 'u', 's', 'del', 'ins', 'sub', 'sup', 'mark', 'small',
  'code', 'pre', 'kbd', 'blockquote', 'ul', 'ol', 'li', 'dl', 'dt', 'dd',
  'table', 'caption', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td',
  'a', 'details', 'summary',
]
const PREVIEW_ATTRS = ['href', 'title', 'start', 'align', 'colspan', 'rowspan', 'open']
const HTML_NAMESPACE = 'http://www.w3.org/1999/xhtml'
const HIDDEN_TAGS = new Set(['script', 'style', 'template', 'iframe', 'object', 'embed', 'video', 'audio', 'head'])
const TAG_ATTRS: Record<string, string[]> = {
  a: ['href', 'title'],
  ol: ['start'],
  td: ['align', 'colspan', 'rowspan'],
  th: ['align', 'colspan', 'rowspan'],
  details: ['open'],
}

/** Construct only known HTML elements; never clone resource-bearing nodes into
 * the preview, even if the export sanitizer allows them. */
function appendPreviewNode(node: Node, target: HTMLElement) {
  const doc = target.ownerDocument
  if (node.nodeType === Node.TEXT_NODE) {
    target.append(doc.createTextNode(node.textContent ?? ''))
    return
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return
  const element = node as Element
  if (element.namespaceURI !== HTML_NAMESPACE) return
  const tag = element.localName
  if (HIDDEN_TAGS.has(tag)) return
  if (tag === 'img') {
    const alt = element.getAttribute('alt')
    target.append(doc.createTextNode(alt ? `[Image: ${alt} (not loaded)]` : '[Image not loaded]'))
    return
  }
  if (tag === 'input') {
    if (element.getAttribute('type') === 'checkbox') {
      target.append(doc.createTextNode(element.hasAttribute('checked') ? '[x]' : '[ ]'))
    }
    return
  }
  if (!PREVIEW_TAGS.includes(tag)) {
    // Retain text/fallback content of unsupported wrappers (e.g. picture).
    for (const child of element.childNodes) appendPreviewNode(child, target)
    return
  }
  const safe = doc.createElement(tag)
  for (const name of Object.hasOwn(TAG_ATTRS, tag) ? TAG_ATTRS[tag] : []) {
    const value = element.getAttribute(name)
    if (value !== null) safe.setAttribute(name, value)
  }
  for (const child of element.childNodes) appendPreviewNode(child, safe)
  target.append(safe)
}

function emptyResult(): RenderResult {
  return { html: '', previewHtml: '', error: null }
}

/**
 * Parse markup in a template's inert owner document and sanitize the DOM in place.
 * Neither the original nor the sanitized export markup enters the live document.
 * The preview additionally has a narrow allowlist: no image/media/embedded
 * resource elements, style or automatic URL-loading attributes.
 */
export function renderMarkdown(input: string): RenderResult {
  if (!input.trim() || typeof document === 'undefined' || !DOMPurify.isSupported) {
    return emptyResult()
  }

  try {
    const template = document.createElement('template')
    template.innerHTML = marked.parse(input) as string
    const container = template.content.ownerDocument.createElement('div')
    container.append(template.content)
    DOMPurify.sanitize(container, { IN_PLACE: true })
    const html = container.innerHTML

    // The copied HTML keeps sanitized image/link markup. Preview images as
    // inert text, without exposing a source URL or requesting the resource.
    const preview = container.ownerDocument.createElement('div')
    for (const child of container.childNodes) appendPreviewNode(child, preview)
    DOMPurify.sanitize(preview, {
      IN_PLACE: true,
      ALLOWED_TAGS: PREVIEW_TAGS,
      ALLOWED_ATTR: PREVIEW_ATTRS,
      ALLOW_DATA_ATTR: false,
      ALLOW_ARIA_ATTR: false,
    })
    // Links remain available for deliberate clicks, never with a ping target.
    for (const link of preview.querySelectorAll('a[href]')) {
      link.setAttribute('rel', 'noreferrer noopener')
    }
    return { html, previewHtml: preview.innerHTML, error: null }
  } catch {
    return emptyResult()
  }
}
