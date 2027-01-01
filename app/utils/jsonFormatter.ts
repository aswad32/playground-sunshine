export interface FormatResult {
  output: string
  error: string | null
}

// Keep scalar lexemes instead of materializing JSON numbers as IEEE-754 values.
// A member list also avoids losing duplicate names or special keys like __proto__.
type JsonNode = string | { items: JsonNode[] } | { members: { key: string, value: JsonNode }[] }
const MAX_INPUT = 1024 * 1024
const MAX_OUTPUT = 8 * MAX_INPUT
const MAX_DEPTH = 256
class JsonLimitError extends Error {}

function parseJson(input: string): JsonNode {
  let offset = 0
  const whitespace = /[ \t\r\n]*/y
  const primitive = /-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?|true|false|null/y
  const identifier = /[a-zA-Z_$][a-zA-Z0-9_$]*/y
  function skip() {
    whitespace.lastIndex = offset
    whitespace.exec(input)
    offset = whitespace.lastIndex
  }
  function take(pattern: RegExp): string {
    pattern.lastIndex = offset
    const match = pattern.exec(input)
    if (!match) throw new SyntaxError()
    offset = pattern.lastIndex
    return match[0]
  }
  function quoted(): string {
    const start = offset++
    while (offset < input.length) {
      const char = input[offset++]
      if (char === '\\') {
        offset++
      } else if (char === '"') {
        const lexeme = input.slice(start, offset)
        JSON.parse(lexeme) // validate escapes and control characters; never parse numeric tokens
        return lexeme
      }
    }
    throw new SyntaxError()
  }
  function consume(char: string): boolean {
    skip()
    if (input[offset] !== char) return false
    offset++
    return true
  }
  function requireChar(char: string) {
    if (!consume(char)) throw new SyntaxError()
  }
  function value(depth: number): JsonNode {
    if (depth > MAX_DEPTH) throw new JsonLimitError('JSON is nested too deeply to format safely.')
    if (consume('{')) {
      const members: { key: string, value: JsonNode }[] = []
      if (!consume('}')) {
        do {
          skip()
          const key = input[offset] === '"' ? quoted() : JSON.stringify(take(identifier))
          requireChar(':')
          members.push({ key, value: value(depth + 1) })
          if (consume('}')) return { members }
          requireChar(',')
          // Relax only actual trailing separators, never quoted text.
        } while (!consume('}'))
      }
      return { members }
    }
    if (consume('[')) {
      const items: JsonNode[] = []
      if (!consume(']')) {
        do {
          items.push(value(depth + 1))
          if (consume(']')) return { items }
          requireChar(',')
        } while (!consume(']'))
      }
      return { items }
    }
    skip()
    return input[offset] === '"' ? quoted() : take(primitive)
  }
  const root = value(0)
  skip()
  if (offset !== input.length) throw new SyntaxError()
  return root
}

function compareKeys(a: string, b: string) {
  return a.localeCompare(b, undefined, { sensitivity: 'base' })
}

export function sortTopLevelKeys(value: unknown): unknown {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return value
  return Object.fromEntries(Object.entries(value).sort(([a], [b]) => compareKeys(a, b)))
}

function renderJson(root: JsonNode, pretty: boolean, sortKeys: boolean): string {
  const chunks: string[] = []
  let length = 0
  function emit(text: string) {
    length += text.length
    if (length > MAX_OUTPUT) throw new JsonLimitError('Formatted JSON would be too large. Try Minify or a smaller document.')
    chunks.push(text)
  }
  function indent(depth: number) {
    if (pretty) emit('\n' + '  '.repeat(depth))
  }
  function visit(node: JsonNode, depth: number) {
    if (typeof node === 'string') {
      emit(node)
      return
    }
    if ('members' in node) {
      const members = depth === 0 && sortKeys
        ? node.members.map(member => ({ ...member, name: JSON.parse(member.key) as string }))
            .sort((a, b) => compareKeys(a.name, b.name))
        : node.members
      emit('{')
      members.forEach(({ key, value }, i) => {
        if (i) emit(',')
        indent(depth + 1)
        emit(key)
        emit(pretty ? ': ' : ':')
        visit(value, depth + 1)
      })
      if (members.length) indent(depth)
      emit('}')
    } else {
      emit('[')
      node.items.forEach((item, i) => {
        if (i) emit(',')
        indent(depth + 1)
        visit(item, depth + 1)
      })
      if (node.items.length) indent(depth)
      emit(']')
    }
  }
  visit(root, 0)
  return chunks.join('')
}

function transform(input: string, pretty: boolean, sortKeys = false): FormatResult {
  try {
    if (input.length > MAX_INPUT) throw new JsonLimitError('JSON input is too large. Use at most 1,048,576 characters.')
    const trimmed = input.trim()
    if (!trimmed) return { output: '', error: null }
    return { output: renderJson(parseJson(trimmed), pretty, sortKeys), error: null }
  } catch (cause) {
    return {
      output: '',
      error: cause instanceof JsonLimitError
        ? cause.message
        : 'This does not look like valid JSON. Check for missing quotes, commas, or brackets.',
    }
  }
}

export function formatJson(input: string, options?: { sortKeys?: boolean }): FormatResult {
  return transform(input, true, options?.sortKeys)
}

export function minifyJson(input: string, options?: { sortKeys?: boolean }): FormatResult {
  return transform(input, false, options?.sortKeys)
}
