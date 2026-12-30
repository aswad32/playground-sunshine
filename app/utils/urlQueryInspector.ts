export const MAX_QUERY_INPUT_LENGTH = 100_000
export const MAX_QUERY_PAIRS = 1_000

export interface QueryPair {
  name: string
  value: string
}

export type QueryResult =
  | { status: 'empty' }
  | { status: 'error'; message: string }
  | { status: 'success'; pairs: QueryPair[] }

function decodePart(part: string): string {
  return decodeURIComponent(part.replace(/\+/g, ' '))
}

export function inspectQuery(input: string): QueryResult {
  if (input.length > MAX_QUERY_INPUT_LENGTH) {
    return { status: 'error', message: 'URL exceeds the input limit. Shorten it to continue.' }
  }
  const url = input.trim()
  if (!url) return { status: 'empty' }
  // Reject browser URL preprocessing that could silently change the query.
  if (!/^https?:\/\/[^/?#\\]/i.test(url) || /[\u0000-\u0020\u007f\\]/.test(url)) {
    return { status: 'error', message: 'Enter an absolute HTTP or HTTPS URL without spaces or control characters.' }
  }
  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') throw new Error()
  } catch {
    return { status: 'error', message: 'Enter a valid absolute HTTP or HTTPS URL.' }
  }
  // Split the original query before decoding so encoded delimiters stay in values.
  const beforeFragment = url.split('#', 1)[0]!
  const queryStart = beforeFragment.indexOf('?')
  const segments = queryStart === -1 ? [] : beforeFragment.slice(queryStart + 1).split('&').filter(Boolean)
  if (segments.length > MAX_QUERY_PAIRS) {
    return { status: 'error', message: 'Query exceeds the parameter limit. Shorten it to continue.' }
  }
  try {
    const pairs = segments.map((segment) => {
      const equals = segment.indexOf('=')
      return {
        name: decodePart(equals === -1 ? segment : segment.slice(0, equals)),
        value: decodePart(equals === -1 ? '' : segment.slice(equals + 1)),
      }
    })
    return { status: 'success', pairs }
  } catch {
    return { status: 'error', message: 'Query contains malformed percent escapes or invalid UTF-8. No decoded result is available.' }
  }
}
