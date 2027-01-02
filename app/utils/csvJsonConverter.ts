import Papa from 'papaparse'

export type ConversionDirection = 'csv-to-json' | 'json-to-csv'

export interface ConversionResult {
  output: string
  error: string | null
}

export function csvToJson(input: string): ConversionResult {
  if (!input.trim()) return { output: '', error: null }

  const result = Papa.parse<Record<string, string>>(input.trim(), {
    header: true,
    skipEmptyLines: true,
    dynamicTyping: false,
  })

  // Papa may return data even when a structural error destroyed record boundaries
  // or moved extra fields outside the header. Never export those partial rows.
  // Short rows are intentionally padded; delimiter detection may warn on valid
  // one-column CSV. These are the only non-fatal diagnostics.
  const fatal = result.errors.find(error =>
    error.code !== 'TooFewFields' && error.code !== 'UndetectableDelimiter',
  )
  if (fatal) {
    const record = typeof fatal.row === 'number' && Number.isSafeInteger(fatal.row) && fatal.row >= 0
      ? fatal.row + 1
      : null
    if (fatal.code === 'TooManyFields') {
      return {
        output: '',
        error: `CSV has more fields than the header${record === null ? '' : ` in data record ${record}`}. Check the delimiters and quoted fields.`,
      }
    }
    if (fatal.code === 'MissingQuotes' || fatal.code === 'InvalidQuotes') {
      return {
        output: '',
        error: `CSV has malformed quoted fields${record === null ? '' : ` near parser record ${record}`}. Check matching and escaped quotes.`,
      }
    }
    return { output: '', error: 'CSV could not be parsed safely. Check the record structure.' }
  }

  // Keep the previous no-data diagnostic without exposing parser internals.
  if (result.errors.length > 0 && result.data.length === 0) {
    return { output: '', error: 'CSV could not be parsed into data records. Check the header and delimiters.' }
  }

  // Collect all field names from the header
  const fields = result.meta.fields ?? []

  // Normalize: fill missing fields with empty string
  const normalized = result.data.map((row) => {
    const filled: Record<string, string> = {}
    for (const field of fields) {
      filled[field] = row[field] ?? ''
    }
    return filled
  })

  return { output: JSON.stringify(normalized, null, 2), error: null }
}

export function jsonToCsv(input: string): ConversionResult {
  if (!input.trim()) return { output: '', error: null }

  let parsed: unknown
  try {
    parsed = JSON.parse(input.trim())
  } catch {
    return {
      output: '',
      error: "This doesn't look like valid JSON. Make sure it's a JSON array of objects.",
    }
  }

  if (!Array.isArray(parsed)) {
    return {
      output: '',
      error: 'JSON → CSV conversion expects a JSON array of objects.',
    }
  }

  if (parsed.length === 0) {
    return { output: '', error: null }
  }

  const isObjectRow = (row: unknown): row is Record<string, unknown> =>
    typeof row === 'object' && row !== null && !Array.isArray(row)

  if (!parsed.every(isObjectRow)) {
    return {
      output: '',
      error: 'Each item in the JSON array must be an object, not an array or primitive value.',
    }
  }

  // Papa.unparse defaults to the first object's keys, dropping later-only fields.
  const fields = [...new Set(parsed.flatMap(row => Object.keys(row)))]
  if (fields.length === 0) {
    return { output: '', error: 'The JSON objects must contain at least one field.' }
  }

  const data = parsed.map(row =>
    fields.map(field => {
      // Do not read inherited properties when a later row omits a field.
      if (!Object.prototype.hasOwnProperty.call(row, field)) return ''
      const value = row[field]
      if (value === null) return ''
      if (typeof value === 'object') return JSON.stringify(value)
      return value
    }),
  )

  const result = Papa.unparse({ fields, data })
  return { output: result, error: null }
}

export function convert(input: string, direction: ConversionDirection): ConversionResult {
  if (direction === 'csv-to-json') return csvToJson(input)
  return jsonToCsv(input)
}
