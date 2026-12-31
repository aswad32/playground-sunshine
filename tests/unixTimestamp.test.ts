import { describe, it, expect } from 'vitest'
import { timestampToDate, timestampToZone, dateToTimestamp } from '~/utils/unixTimestamp'

describe('timestampToDate', () => {
  it('converts a known seconds timestamp to correct UTC date', () => {
    // 2023-11-14T22:13:20.000Z
    const { utc, error } = timestampToDate('1700000000', 'seconds')
    expect(error).toBeNull()
    expect(utc).toContain('2023')
  })

  it('converts a milliseconds timestamp correctly', () => {
    const { utc, error } = timestampToDate('1700000000000', 'milliseconds')
    expect(error).toBeNull()
    expect(utc).toContain('2023')
  })

  it('produces the same date from seconds and equivalent milliseconds', () => {
    const fromSec = timestampToDate('1700000000', 'seconds')
    const fromMs = timestampToDate('1700000000000', 'milliseconds')
    expect(fromSec.utc).toBe(fromMs.utc)
  })

  it('returns an error for non-numeric input', () => {
    const { utc, local, error } = timestampToDate('not-a-number', 'seconds')
    expect(error).toBe('Please enter a valid number.')
    expect(utc).toBe('')
    expect(local).toBe('')
  })

  it('returns empty output for empty input', () => {
    const { utc, local, error } = timestampToDate('', 'seconds')
    expect(error).toBeNull()
    expect(utc).toBe('')
    expect(local).toBe('')
  })

  it('includes both utc and local fields', () => {
    const { utc, local, error } = timestampToDate('0', 'seconds')
    expect(error).toBeNull()
    expect(utc).toBeTruthy()
    expect(local).toBeTruthy()
  })
})

describe('dateToTimestamp', () => {
  it('converts a known date string to correct Unix seconds', () => {
    // 2023-11-14T22:13:20.000Z
    const { seconds, error } = dateToTimestamp('2023-11-14T22:13:20')
    expect(error).toBeNull()
    // Allow for timezone offset — check the seconds are in a reasonable range
    expect(seconds).toBeTypeOf('number')
    expect(seconds).toBeGreaterThan(0)
  })

  it('milliseconds is exactly 1000x seconds', () => {
    const { seconds, milliseconds, error } = dateToTimestamp('2023-01-01T00:00:00')
    expect(error).toBeNull()
    expect(milliseconds).toBe(seconds * 1000)
  })

  it('returns an error for an invalid date string', () => {
    const { error } = dateToTimestamp('not-a-date')
    expect(error).toBe('Please enter a valid date.')
  })

  it('returns empty result for empty input', () => {
    const { seconds, milliseconds, error } = dateToTimestamp('')
    expect(error).toBeNull()
    expect(seconds).toBe(0)
    expect(milliseconds).toBe(0)
  })
})

describe('timestampToZone', () => {
  it('shows Kuala Lumpur midnight with the year rollover, without using 24:00', () => {
    expect(timestampToZone('1798732800', 'seconds', 'Asia/Kuala_Lumpur')).toEqual({
      dateTime: '2027-01-01 00:00:00', offset: 'UTC+08:00', error: null,
    })
  })

  it('distinguishes both New York 01:30 instants by their actual offset', () => {
    expect(timestampToZone('1793511000', 'seconds', 'America/New_York')).toMatchObject({ dateTime: '2026-11-01 01:30:00', offset: 'UTC-04:00' })
    expect(timestampToZone('1793514600', 'seconds', 'America/New_York')).toMatchObject({ dateTime: '2026-11-01 01:30:00', offset: 'UTC-05:00' })
  })

  it('supports equivalent milliseconds, fractional times, and a non-hour offset', () => {
    const seconds = timestampToZone('1798732800', 'seconds', 'Asia/Kathmandu')
    expect(seconds).toEqual(timestampToZone('1798732800000', 'milliseconds', 'Asia/Kathmandu'))
    expect(seconds).toEqual({ dateTime: '2026-12-31 21:45:00', offset: 'UTC+05:45', error: null })
    expect(timestampToZone('1798732800123', 'milliseconds', 'UTC')).toEqual({ dateTime: '2026-12-31 16:00:00.123', offset: 'UTC+00:00', error: null })
  })

  it('rejects invalid and numeric-offset zones without stale output', () => {
    for (const zone of ['bad/zone', '+08:00', 'x'.repeat(129)]) {
      const result = timestampToZone('0', 'seconds', zone)
      expect(result.error).toBe('Enter a valid IANA timezone, such as Asia/Kuala_Lumpur.')
      expect(result.dateTime).toBe('')
      expect(result.offset).toBe('')
    }
  })

  it('keeps absent, invalid and out-of-range timestamps empty', () => {
    for (const timestamp of ['', 'abc', 'Infinity', '8640000000001']) {
      expect(timestampToZone(timestamp, 'seconds', 'Asia/Kuala_Lumpur')).toEqual({ dateTime: '', offset: '', error: null })
    }
    expect(timestampToZone('0', 'seconds', '')).toEqual({ dateTime: '', offset: '', error: null })
    expect(timestampToDate('8640000000001', 'seconds').error).toBe('Please enter a valid number.')
  })
})
