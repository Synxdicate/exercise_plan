import { describe, expect, it } from 'vitest'
import { tierReady } from '../programFit'


describe('tierReady', () => {
  it('needs the first long run of the time table (5% GPS slack), only for half/full', () => {
    const c = (km: number) => ({ longestKm: km, longestMin: km * 8 })
    expect(tierReady('half', c(9.6))).toBe(true)
    expect(tierReady('half', c(9))).toBe(false)
    expect(tierReady('full', c(19))).toBe(true)
    expect(tierReady('ten', c(30))).toBe(false)
  })
})
