import { describe, expect, it } from 'vitest'
import { programs, startSessions, TIER_ENTRY, variants, weekKm, weekPlan } from '../../data/programs'
import { weeklySets } from '../../data/muscles'

const race = ['mini', 'five', 'ten', 'half', 'full'] as const
const running = ['base', ...race] as const

describe('โปรแกรมวิ่ง', () => {
  for (const p of running) {
    const n = programs[p].weeks

    it(`${p}: ระยะต่อสัปดาห์ไม่เพิ่มเกิน 20% จากสัปดาห์ที่มากที่สุดก่อนหน้า (งานวิจัยพบความเสี่ยงที่ >30%)`, () => {
      let peak = 0
      for (let w = 1; w <= n; w++) {
        const km = weekKm(p, w)
        if (peak) expect(km / peak).toBeLessThanOrEqual(1.2)
        peak = Math.max(peak, km)
      }
    })

    if (p !== 'base') it(`${p}: สัปดาห์สุดท้ายคือวันแข่งระยะเต็ม และมี taper ก่อนแข่ง`, () => {
      const race = variants(p, n).gym.at(-1)!
      expect(race.runKind).toBe('race')
      expect(race.targetKm).toBe(programs[p].raceKm)
      const peak = Math.max(...Array.from({ length: n }, (_, i) => weekKm(p, i + 1)))
      // สัปดาห์ก่อนแข่งลดปริมาณ ≥20% และสัปดาห์แข่ง (ไม่รวมวันแข่ง) เหลือไม่เกินครึ่งของพีค
      expect(weekKm(p, n - 1)).toBeLessThanOrEqual(peak * 0.8)
      expect(weekKm(p, n) - race.targetKm!).toBeLessThanOrEqual(peak * 0.5)
    })

    it(`${p}: วิ่งหนัก (tempo/interval) ไม่เกิน 1 ครั้งต่อสัปดาห์ ที่เหลือเป็นวิ่งเบา (Seiler 2010)`, () => {
      for (let w = 1; w <= n; w++) {
        const hard = variants(p, w).gym.filter(d => d.runKind === 'tempo' || d.runKind === 'interval')
        expect(hard.length).toBeLessThanOrEqual(1)
      }
    })

    it(`${p}: ทุกสัปดาห์มี 7 วัน มีวันพักอย่างน้อย 1 วัน และเวทไม่เกิน 2 วัน`, () => {
      for (let w = 1; w <= n; w++) {
        const days = weekPlan(p, w, () => 'gym')
        expect(days).toHaveLength(7)
        expect(days.some(d => d.type === 'rest')).toBe(true)
        expect(days.filter(d => d.type === 'strength').length).toBeLessThanOrEqual(2)
      }
    })
  }

  it('base: วนรอบได้ ข้ามจากสัปดาห์ลดกลับไปสัปดาห์ 1 เพิ่มไม่เกิน 20% และไม่มีวันแข่ง', () => {
    const n = programs.base.weeks
    expect(weekKm('base', 1) / weekKm('base', n)).toBeLessThanOrEqual(1.2)
    for (let w = 1; w <= n; w++) expect(variants('base', w).gym.some(d => d.runKind === 'race')).toBe(false)
  })

  it('วิ่งแต่ละครั้งไม่ยาวเกิน 110% ของครั้งที่ยาวที่สุดใน 30 วันก่อนหน้า ยกเว้นวันแข่ง (Frandsen 2025)', () => {
    // ระยะวิ่งยาวที่ควรทำได้ก่อนเริ่มแต่ละโปรแกรม (ตามที่เขียนใน summary)
    const base = { base: 5, mini: 5, five: 5, ten: 5, half: 7, full: 18 } as const
    for (const p of running) {
      const cycles = programs[p].ongoing ? 2 : 1 // โปรแกรมวนรอบ ตรวจรอยต่อรอบด้วย
      const sessions: { day: number; km: number; race: boolean }[] = [{ day: -1, km: base[p], race: false }]
      for (let c = 0; c < cycles; c++) for (let w = 1; w <= programs[p].weeks; w++)
        variants(p, w).gym.forEach((d, i) => { if (d.type === 'run' && d.targetKm) sessions.push({ day: (c * programs[p].weeks + w - 1) * 7 + i, km: d.targetKm, race: d.runKind === 'race' }) })
      for (const s of sessions.slice(1)) {
        if (s.race) continue
        const prev = Math.max(...sessions.filter(x => x.day < s.day && x.day >= s.day - 30).map(x => x.km))
        expect(s.km, `${p} day ${s.day}: ${s.km} vs ${prev}`).toBeLessThanOrEqual(prev * 1.1 + 1e-9)
      }
    }
  })

  it('ไม่วิ่งหนัก/วิ่งยาวในวันถัดจากเวทขา ผลกระทบอยู่ราว 6–48 ชม. (Doma 2017)', () => {
    const legs = /squat|deadlift|rdl|split|lunge|leg curl|pistol|bridge/i
    for (const p of ['physique', ...running] as const) {
      const weeks = programs[p].weeks
      for (let w = 1; w <= weeks; w++) for (const m of ['gym', 'park'] as const) {
        const days = variants(p, w)[m]
        days.forEach((d, i) => {
          if (d.type !== 'strength' || !d.exercises.some(e => legs.test(e.name))) return
          for (const next of [days[i + 1]].filter(Boolean)) {
            expect(['tempo', 'interval', 'long', 'race'].includes(next.runKind ?? ''), `${p} w${w} ${m}: ${d.day} → ${next.day}`).toBe(false)
          }
        })
      }
    }
  })

  it('โปรแกรมหุ่นในยิม: กล้ามหลักได้ ~10 เซ็ต/สัปดาห์ (Schoenfeld 2017: ≥10 ดีกว่า)', () => {
    const sets = weeklySets(variants('physique', 1).gym)
    for (const m of ['chest', 'lats', 'upperBack', 'quads', 'glutes'] as const) expect(sets[m] ?? 0, m).toBeGreaterThanOrEqual(10)
    for (const m of ['hamstrings', 'sideDelts'] as const) expect(sets[m] ?? 0, m).toBeGreaterThanOrEqual(9)
  })

  it('โปรแกรมหุ่นในสวน: กล้ามใหญ่ได้ ≥ 8 เซ็ต/สัปดาห์', () => {
    const sets = weeklySets(variants('physique', 1).park)
    for (const m of ['chest', 'lats', 'upperBack', 'quads', 'glutes', 'hamstrings'] as const) expect(sets[m] ?? 0, m).toBeGreaterThanOrEqual(8)
  })

  it('ยิมกับสวนต่างกันแค่วันเวท', () => {
    for (const p of ['physique', ...running] as const) {
      const v = variants(p, 3)
      v.gym.forEach((g, i) => {
        if (g.type !== 'strength') expect(v.park[i]).toEqual(g)
        else expect(v.park[i].type).toBe('strength')
      })
    }
  })

  it('weekPlan ใส่ location ตามที่เลือกทีละวัน', () => {
    const days = weekPlan('physique', 1, i => (i === 4 ? 'park' : 'gym'))
    expect(days[0].location).toBe('gym')
    expect(days[4].location).toBe('park')
    expect(days[1].location).toBeUndefined()
  })

  it('เวทอย่างเดียว: 4 วัน ไม่มีวิ่ง กล้ามหลัก ≥10 เซ็ต/สัปดาห์ และสัปดาห์ 4 เป็น deload', () => {
    for (const m of ['gym', 'park'] as const) {
      const days = variants('strength', 1)[m]
      expect(days).toHaveLength(7)
      expect(days.filter(d => d.type === 'strength')).toHaveLength(4)
      expect(days.some(d => d.type === 'run')).toBe(false)
    }
    const sets = weeklySets(variants('strength', 1).gym)
    for (const mu of ['chest', 'lats', 'upperBack', 'quads', 'glutes', 'hamstrings'] as const) expect(sets[mu] ?? 0, mu).toBeGreaterThanOrEqual(10)
    const total = (w: number) => variants('strength', w).gym.flatMap(d => d.exercises).reduce((a, e) => a + (parseInt(e.sets, 10) || 0), 0)
    expect(total(4)).toBeLessThanOrEqual(total(1) * 0.7) // ครึ่งหนึ่งปัดขึ้น (3 เซ็ต → 2)
    expect(weekKm('strength', 1)).toBe(0)
  })
})

describe('เนินสั้น', () => {
  it('มีทุกสัปดาห์คู่ที่ไม่ใช่สัปดาห์ลด/taper และไม่นับเป็นวันหนัก', () => {
    let hills = 0
    for (let w = 1; w <= programs.half.weeks; w++) {
      const days = variants('half', w).gym
      const h = days.find(d => d.title.includes('เนินสั้น'))
      if (h) { hills++; expect(w % 2).toBe(0); expect(h.runKind).toBe('easy'); expect(h.guide?.some(s => s.label === 'ขึ้นเนิน')).toBe(true) }
    }
    expect(hills).toBeGreaterThanOrEqual(4)
  })
})

describe('เวทของนักวิ่ง (จาก อ.เอกวิทย์ + งานวิจัย)', () => {
  it('มีสะโพกด้านข้าง น่องทั้งสองมัด และกระโดดเขย่งตั้งแต่สัปดาห์ 4 (ไม่ใส่ช่วง taper)', () => {
    for (const m of ['gym', 'park'] as const) {
      const names = (w: number) => variants('half', w)[m].flatMap(d => d.exercises.map(e => e.name))
      expect(names(1)).toContain(m === 'gym' ? 'Banded Lateral Walk' : 'Side-lying Hip Abduction')
      expect(names(1).some(n => /Seated Calf Raise|Bent-knee Calf Raise/.test(n)), m).toBe(true)
      expect(names(2)).not.toContain('Pogo Jumps')
      expect(names(5)).toContain('Pogo Jumps')
      expect(names(programs.half.weeks)).not.toContain('Pogo Jumps')
    }
  })
})

describe('เริ่มวิ่ง (วิ่งสลับเดิน)', () => {
  it('9 สัปดาห์: วิ่ง 3 วัน + เวท 2 วัน มีวันพัก และไม่มีวันหนัก/วิ่งยาว', () => {
    for (let w = 1; w <= 9; w++) {
      const days = variants('start', w).gym
      expect(days).toHaveLength(7)
      expect(days.filter(d => d.type === 'run')).toHaveLength(3)
      expect(days.filter(d => d.type === 'strength')).toHaveLength(2)
      expect(days.some(d => d.type === 'rest')).toBe(true)
      expect(days.every(d => d.type !== 'run' || d.runKind === 'easy')).toBe(true)
      expect(days.flatMap(d => d.exercises).some(e => e.name === 'Pogo Jumps')).toBe(false)
    }
  })
  it('ช่วงวิ่งค่อย ๆ ยาวขึ้น: เวลาวิ่งต่อ session เพิ่มไม่เกิน 6 นาทีต่อสัปดาห์ จบที่วิ่งต่อเนื่อง 30 นาที', () => {
    let prevMax = 0
    for (let w = 1; w <= 9; w++) {
      const s = startSessions(w)
      if (w > 1) for (const x of s) expect(x.runMin - prevMax, `w${w}`).toBeLessThanOrEqual(6)
      for (const x of s) expect(x.longest).toBeGreaterThanOrEqual(1)
      prevMax = Math.max(prevMax, ...s.map(x => x.runMin))
    }
    expect(startSessions(9)[2]).toMatchObject({ runMin: 30, longest: 30 })
    // ช่วงวิ่งต่อเนื่องยาวสุดเพิ่มทีละไม่เกิน 10 นาที (สัปดาห์สุดท้าย 20 → 25 → 30)
    const longest = Array.from({ length: 9 }, (_, i) => startSessions(i + 1).map(x => x.longest)).flat()
    longest.forEach((v, i) => i && expect(v - Math.max(...longest.slice(0, i))).toBeLessThanOrEqual(10))
  })
  it('มีเสียงนำ: เดินวอร์ม → วิ่ง/เดินสลับ → เดินคูลดาวน์ และไม่คุมเพซ', () => {
    const d = variants('start', 1).gym.find(x => x.key === 'rw1')!
    expect(d.guide?.[0]).toMatchObject({ kind: 'warm', sec: 300 })
    expect(d.guide?.filter(s => s.kind === 'work')).toHaveLength(8)
    expect(d.guide?.every(s => !s.pace)).toBe(true)
    expect(weekKm('start', 1)).toBe(0)
  })
})

describe('วันสวนไม่มีท่าที่ต้องใช้อุปกรณ์ยิม', () => {
  it('ท่าในโปรแกรมทุกท่าของวันสวนทำได้ที่สวน และท่าที่สลับเป็นท่ายิมไม่ถูกใช้วันสวน', async () => {
    const { libEx } = await import('../../data/library')
    const { applyCustom } = await import('../program')
    for (const id of Object.keys(programs) as (keyof typeof programs)[])
      for (let w = 1; w <= programs[id].weeks; w++)
        for (const d of variants(id, w).park) for (const e of d.exercises) expect(libEx(e.name)?.where, `${id} w${w} ${e.name}`).not.toBe('gym')
    const park = weekPlan('start', 1, () => 'park')
    const swapped = applyCustom(park, 'start', { 'Hollow Body Hold': 'Ab Wheel Rollout' }, {})
    expect(swapped.flatMap(d => d.exercises.map(e => e.name))).not.toContain('Ab Wheel Rollout')
    const gym = applyCustom(weekPlan('physique', 1, () => 'gym'), 'physique', { 'Hanging Leg Raise': 'Ab Wheel Rollout' }, {})
    expect(gym.flatMap(d => d.exercises.map(e => e.name)).includes('Ab Wheel Rollout') || !weekPlan('physique', 1, () => 'gym').some(d => d.exercises.some(e => e.name === 'Hanging Leg Raise'))).toBe(true)
  })
})

describe('ความแข็งแรงตามช่วง (อ.เอกวิทย์ Part II)', () => {
  it('เขย่งค้างสัปดาห์ 1–3 ก่อนกระโดด · Nordic ตั้งแต่สัปดาห์ 3 ไม่ใส่ช่วง taper · มินิมีเขย่งค้าง ไม่มีกระโดด', () => {
    const names = (p: 'ten' | 'mini', w: number) => variants(p, w).gym.flatMap(d => d.exercises.map(e => e.name))
    expect(names('ten', 1)).toContain('Isometric Calf Hold')
    expect(names('ten', 4)).not.toContain('Isometric Calf Hold')
    expect(names('ten', 4)).toContain('Pogo Jumps')
    expect(names('ten', 2)).not.toContain('Nordic Curl')
    expect(names('ten', 3)).toContain('Nordic Curl')
    expect(names('ten', programs.ten.weeks)).not.toContain('Nordic Curl')
    for (let w = 1; w <= programs.mini.weeks; w++) expect(names('mini', w)).not.toContain('Pogo Jumps')
    expect(names('mini', 1)).toContain('Isometric Calf Hold')
  })
  it('วันแข่งใช้ระยะงานจริงได้ (มินิขอนแก่น 11.55 กม.)', async () => {
    const { withRaceKm } = await import('../program')
    const race = withRaceKm(variants('mini', 10).gym, 11.55).find(d => d.runKind === 'race')!
    expect(race.targetKm).toBe(11.55)
    expect(race.title).toContain('11.55 กม.')
  })
})

describe('home (in-room) variant', () => {
  it('no home strength day needs a bar or gym machine, and no exercise repeats within a day', async () => {
    const { programs, variants } = await import('../../data/programs')
    const { homeUsable, libEx } = await import('../../data/library')
    for (const id of Object.keys(programs) as (keyof typeof programs)[])
      for (let w = 1; w <= programs[id].weeks; w++)
        for (const d of variants(id, w).home) {
          if (d.type !== 'strength') continue
          const names = d.exercises.map(e => e.name)
          expect(new Set(names).size, `${id} w${w} ${d.title}`).toBe(names.length)
          for (const n of names) if (n !== 'Cindy (AMRAP)') expect(homeUsable(n), `${id} w${w} ${n}`).toBe(true)
          for (const n of names) if (n !== 'Cindy (AMRAP)') expect(libEx(n), n).toBeTruthy()
          expect(d.title).not.toMatch(/สวน/)
        }
  })
})

describe('mini race rehearsal', () => {
  it('long runs in weeks 7–8 rehearse race-day kit, pace and run-walk ratio; taper/race week do not', () => {
    const long = (w: number) => weekPlan('mini', w, () => 'gym').find(d => d.key === 'long')!
    for (const w of [7, 8]) expect(long(w).note, `w${w}`).toMatch(/ซ้อมใหญ่วันแข่ง/)
    for (const w of [6, 9, 10]) expect(long(w).note ?? '', `w${w}`).not.toMatch(/ซ้อมใหญ่วันแข่ง/)
  })
})

describe('English content', () => {
  const thai = /[฀-๿]/
  it('every reference, channel, category and location has English text', async () => {
    const { references, channels, catEn } = await import('../../data/sources')
    const { locationInfo } = await import('../../data/programs')
    for (const r of references) {
      expect(r.usedEn, r.title).toBeTruthy()
      expect(r.usedEn, r.title).not.toMatch(thai)
      expect(catEn[r.cat], r.cat).toBeTruthy()
    }
    for (const c of channels) expect(c.whyEn, c.name).not.toMatch(thai)
    for (const l of Object.values(locationInfo)) expect(l.labelEn + l.textEn).not.toMatch(thai)
  })
})

describe('downhill practice before races (Byrnes 1985)', () => {
  it('one easy run 3–4 weeks before race week, never in taper or non-race programs', async () => {
    const { downhillNote } = await import('../../data/programs')
    for (const id of Object.keys(programs) as (keyof typeof programs)[]) {
      const n = programs[id].weeks
      for (let w = 1; w <= n; w++) {
        const days = weekPlan(id, w, () => 'park').filter(d => d.note?.includes(downhillNote))
        const want = !!programs[id].raceKm && !programs[id].ongoing && (w === n - 4 || w === n - 3)
        expect(days.length, `${id} w${w}`).toBe(want ? 1 : 0)
        if (want) expect(days[0].runKind, `${id} w${w}`).toBe('easy')
      }
    }
  })
})

describe('hilly race course (raceHills)', () => {
  it('adds hill long runs before taper, unconditional downhill practice and race-day hill pacing', async () => {
    const { withHills, downhillNote, hillyDownhillNote, hillyLongNote, hillyRaceNote } = await import('../../data/programs')
    const plan = (w: number) => withHills(weekPlan('mini', w, () => 'park'), 'mini', w)
    const notes = (w: number) => plan(w).map(d => d.note ?? '').join('\n')
    for (const w of [5, 6, 7, 8]) expect(plan(w).find(d => d.key === 'long')!.note, `w${w}`).toContain(hillyLongNote)
    for (const w of [4, 9]) expect(notes(w), `w${w}`).not.toContain(hillyLongNote)
    expect(notes(6)).toContain(hillyDownhillNote)
    expect(notes(6)).not.toContain(downhillNote)
    expect(plan(10).find(d => d.runKind === 'race')!.note).toContain(hillyRaceNote)
    // โปรแกรมไม่แข่งไม่เปลี่ยน
    const base = weekPlan('base', 2, () => 'gym')
    expect(withHills(base, 'base', 2)).toEqual(base)
  })
})

describe('unknown location from newer synced data', () => {
  it('falls back to the gym plan instead of crashing', () => {
    const days = weekPlan('mini', 3, () => 'pool' as never)
    expect(days.every(d => d.type !== 'strength' || (d.location === 'gym' && d.exercises?.length))).toBe(true)
  })
})

describe('race-for-time tier (half/full)', () => {
  const tiered = ['half', 'full'] as const
  for (const p of tiered) {
    const n = programs[p].weeks
    const km = (w: number) => weekKm(p, w, 'time')
    it(`${p}: same safety rules as the standard plan`, () => {
      let peak = 0
      for (let w = 1; w <= n; w++) {
        if (peak) expect(km(w) / peak).toBeLessThanOrEqual(1.2)
        peak = Math.max(peak, km(w))
        const days = variants(p, w, 'time').gym
        expect(days.filter(d => d.runKind === 'tempo' || d.runKind === 'interval').length).toBeLessThanOrEqual(1)
        expect(days.some(d => d.type === 'rest')).toBe(true)
      }
      const race = variants(p, n, 'time').gym.at(-1)!
      expect(race.runKind).toBe('race')
      expect(km(n - 1)).toBeLessThanOrEqual(peak * 0.8)
      expect(km(n) - race.targetKm!).toBeLessThanOrEqual(peak * 0.5)
      // วิ่งแต่ละครั้ง ≤110% ของครั้งที่ยาวที่สุดใน 30 วันก่อน เริ่มจากระยะที่ต้องเคยวิ่งได้ (TIER_ENTRY)
      const sessions = [{ day: -1, km: TIER_ENTRY[p]!, race: false }]
      for (let w = 1; w <= n; w++) variants(p, w, 'time').gym.forEach((d, i) => { if (d.type === 'run' && d.targetKm) sessions.push({ day: (w - 1) * 7 + i, km: d.targetKm, race: d.runKind === 'race' }) })
      for (const s of sessions.slice(1)) if (!s.race) expect(s.km).toBeLessThanOrEqual(Math.max(...sessions.filter(x => x.day < s.day && x.day >= s.day - 30).map(x => x.km)) * 1.1 + 1e-9)
    })
    it(`${p}: more volume than the finish plan, reaching the Fokkema 2020 thresholds`, () => {
      const peak = (t: 'finish' | 'time') => Math.max(...Array.from({ length: n }, (_, i) => weekKm(p, i + 1, t)))
      const longs = Array.from({ length: n - 1 }, (_, i) => variants(p, i + 1, 'time').gym.find(d => d.runKind === 'long')?.targetKm ?? 0)
      expect(peak('time')).toBeGreaterThan(peak('finish') * 1.15)
      if (p === 'half') { expect(peak('time')).toBeGreaterThan(40); expect(Math.max(...longs)).toBeGreaterThanOrEqual(18) }
      else { expect(peak('time')).toBeGreaterThan(65); expect(longs.filter(k => k >= 32).length).toBeGreaterThanOrEqual(3) }
    })
  }
  it('other programs ignore the tier', () => {
    expect(weekKm('ten', 5, 'time')).toBe(weekKm('ten', 5))
    expect(variants('ten', 5, 'time')).toBe(variants('ten', 5))
  })
})
