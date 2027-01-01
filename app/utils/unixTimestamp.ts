export interface TimestampToDateResult {
  utc: string
  local: string
  error: string | null
}

export interface DateToTimestampResult {
  seconds: number
  milliseconds: number
  error: string | null
}

type TimestampUnit = 'seconds' | 'milliseconds'

function parseTimestamp(value: string, unit: TimestampUnit): Date | null {
  if (!value.trim()) return null
  const num = Number(value)
  if (!Number.isFinite(num)) return null
  const date = new Date(unit === 'seconds' ? num * 1000 : num)
  return Number.isFinite(date.getTime()) ? date : null
}

export function timestampToDate(value: string, unit: TimestampUnit): TimestampToDateResult {
  const date = parseTimestamp(value, unit)
  if (!date) return { utc: '', local: '', error: value.trim() ? 'Please enter a valid number.' : null }
  return {
    utc: date.toUTCString(),
    local: date.toLocaleString(),
    error: null,
  }
}

export interface TimestampZoneResult {
  dateTime: string
  offset: string
  error: string | null
}

// This formats a known instant; it never interprets a zoned wall-clock input.
export function timestampToZone(value: string, unit: TimestampUnit, timeZone: string): TimestampZoneResult {
  const empty = { dateTime: '', offset: '', error: null }
  const date = parseTimestamp(value, unit)
  const zone = timeZone.trim()
  if (!zone || !date) return empty

  try {
    // Require a named IANA zone (including named aliases), not a numeric offset.
    // Intl validates the actual identifier and supplies the offset at this instant.
    if (zone.length > 128 || !/^[A-Za-z][A-Za-z0-9_+-]*(?:\/[A-Za-z0-9_+-]+)*$/.test(zone)) throw new RangeError()
    const parts = new Intl.DateTimeFormat('en-GB-u-ca-gregory-nu-latn', {
      timeZone: zone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      era: 'short',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
      timeZoneName: 'longOffset',
    }).formatToParts(date)
    const get = (name: Intl.DateTimeFormatPartTypes) => parts.find(part => part.type === name)?.value ?? ''
    const year = get('year').padStart(4, '0')
    const era = get('era')
    const fraction = date.getUTCMilliseconds() ? '.' + String(date.getUTCMilliseconds()).padStart(3, '0') : ''
    const offset = get('timeZoneName').replace(/^GMT/, 'UTC')
    return {
      dateTime: `${year}-${get('month')}-${get('day')}${era === 'BC' ? ' BC' : ''} ${get('hour')}:${get('minute')}:${get('second')}${fraction}`,
      offset: offset === 'UTC' ? 'UTC+00:00' : offset,
      error: null,
    }
  } catch {
    return { ...empty, error: 'Enter a valid IANA timezone, such as Asia/Kuala_Lumpur.' }
  }
}

export function dateToTimestamp(value: string): DateToTimestampResult {
  if (!value.trim()) return { seconds: 0, milliseconds: 0, error: null }

  const date = new Date(value)

  if (isNaN(date.getTime())) {
    return { seconds: 0, milliseconds: 0, error: 'Please enter a valid date.' }
  }

  const ms = date.getTime()
  return {
    seconds: Math.floor(ms / 1000),
    milliseconds: ms,
    error: null,
  }
}
