import { supabase } from './supabase'
import { clearKeys, hydrate, onWrite, readStored } from './storage'
import { idsOf, mergeConflict, mergeValues } from './merge'
import { syncPhotos } from './photos'
import { sendErrors } from './errors'

// key ที่เก็บขึ้น Supabase (ตาราง user_data: 1 แถวต่อ user ต่อ key)
// 'tab', 'activeRun', 'activeWorkout' ไม่ sync — เป็นสถานะของเครื่องนั้น
export const SYNCED_KEYS = [
  'profile', 'mode', 'week', 'done', 'sessions', 'runs', 'log', 'program', 'raceDate', 'dayLocation',
  'onboarded', 'readiness', 'foodLog', 'screening', 'shoes', 'exerciseSwaps', 'extraExercises', 'goals', 'badgesSeen', 'photos', 'mealSets', 'raceChecklist', 'cross', 'soloMode', 'legTests', 'programStart', 'weekCheck', 'repeatWeeks', 'raceKm', 'sweatTests', 'dayMoves', 'raceCutoff', 'routes', 'raceHills', 'raceTier', 'easeOff', 'raceCourse', 'tendonLog', 'hrMax', 'raceStartTime', 'raceAid', 'cadenceLog', 'cadenceGoal', 'achillesRehab',
] as const

// เจ้าของข้อมูลใน localStorage — กันข้อมูลคนหนึ่งไหลไปบัญชีอื่นบนเครื่องเดียวกัน
const OWNER_KEY = 'owner'
// key ที่แก้แล้วยังไม่ได้ส่งขึ้น server — เก็บถาวรไว้ ปิดแอปตอนออฟไลน์แล้วเปิดใหม่ก็ยังส่งต่อได้
const PENDING_KEY = 'pendingKeys'

const pending = new Set<string>((readStored(PENDING_KEY) as string[] | undefined) ?? [])
const savePending = () => hydrate(PENDING_KEY, [...pending])
// เวอร์ชันบน server (updated_at) ของแต่ละ key ที่เครื่องนี้เห็นล่าสุด (ตอนดึงหรือส่ง) ใช้รู้ว่ามีเครื่องอื่นเขียนทับระหว่างนั้นไหม
const BASE_KEY = 'syncBase'
const base: Record<string, string> = { ...((readStored(BASE_KEY) as Record<string, string> | undefined) ?? {}) }
const saveBase = () => hydrate(BASE_KEY, { ...base })
// id ของรายการในค่าที่เห็นล่าสุด (runs, sessions, routes …) ฐานของการรวม 3 ทาง: แยก "อีกเครื่องลบ" ออกจาก "เครื่องนี้เพิ่ม"
// (รวมแบบเดิมเอาทุก id จึงคืนชีพรอบที่อีกเครื่องลบไปแล้ว)
const BASE_IDS_KEY = 'syncBaseIds'
const baseIds: Record<string, string[]> = { ...((readStored(BASE_IDS_KEY) as Record<string, string[]> | undefined) ?? {}) }
const setBaseIds = (k: string, v: unknown) => { const ids = idsOf(k, v); if (ids) baseIds[k] = ids; else delete baseIds[k] }
const saveBaseIds = () => hydrate(BASE_IDS_KEY, { ...baseIds })
// เทียบเป็นเวลา ไม่ใช่ข้อความ: Postgres คืน "+00:00" แต่ JS เขียน "Z" (ถ้าเทียบข้อความจะดูเหมือนชนทุกครั้ง แล้วรอบที่ลบจะกลับมาจากการรวม)
const sameVersion = (a: string | undefined, b: string) => !!a && Date.parse(a) === Date.parse(b)

let userId: string | null = null
let flushTimer: ReturnType<typeof setTimeout> | undefined
let status: 'idle' | 'saving' | 'offline' = 'idle'
const statusListeners = new Set<() => void>()

const setStatus = (s: typeof status) => {
  status = s
  statusListeners.forEach(l => l())
}
export const getSyncStatus = () => status
export const subscribeSyncStatus = (l: () => void) => {
  statusListeners.add(l)
  return () => void statusListeners.delete(l)
}

// ส่งทีละรอบ ถ้ามีรอบที่กำลังส่งอยู่ ให้รอรอบนั้นก่อน (กัน pull ไปทับค่าที่ยังส่งไม่เสร็จ)
let inFlight: Promise<void> | null = null
function flush(): Promise<void> {
  if (inFlight) return inFlight.then(() => flush())
  inFlight = doFlush().finally(() => { inFlight = null })
  return inFlight
}

async function doFlush() {
  if (!userId || pending.size === 0) return
  // key ที่ไม่มีค่าแล้วไม่ต้องส่ง; ค่า null (เช่น ลบวันแข่ง) = ลบแถวบน server
  // เพราะคอลัมน์ value เป็น NOT NULL — ส่ง null ไปจะทำให้ทั้งรอบล้มเหลวและค้าง "ยังไม่ได้ซิงก์"
  for (const k of [...pending]) if (readStored(k) === undefined) pending.delete(k)
  const keys = [...pending]
  if (!keys.length) return savePending()
  setStatus('saving')
  // ก่อนส่ง: ถ้าค่าบน server เปลี่ยนหลังจากที่เครื่องนี้เห็นล่าสุด (อีกเครื่องเขียนมา) รวมกันก่อน ไม่ส่งทับทั้งก้อน
  const remote = await supabase.from('user_data').select('key, value, updated_at').in('key', keys)
  if (remote.error) {
    setStatus('offline')
    return
  }
  for (const r of remote.data ?? []) {
    const k = r.key as string
    if (sameVersion(base[k], r.updated_at as string) || r.value === null) continue
    const local = readStored(k)
    if (local !== null && local !== undefined) hydrate(k, mergeConflict(k, local, r.value, baseIds[k]))
  }
  const cleared = keys.filter(k => readStored(k) === null)
  const sentAt = new Date().toISOString()
  const rows = keys.filter(k => readStored(k) !== null).map(key => ({ user_id: userId!, key, value: readStored(key), updated_at: sentAt }))
  const [up, del] = await Promise.all([
    rows.length ? supabase.from('user_data').upsert(rows) : { error: null },
    cleared.length ? supabase.from('user_data').delete().eq('user_id', userId).in('key', cleared) : { error: null },
  ])
  if (up.error || del.error) {
    setStatus('offline')
    return
  }
  // ลบเฉพาะ key ที่ค่าไม่ได้เปลี่ยนระหว่างส่ง
  rows.forEach(r => { base[r.key] = sentAt; setBaseIds(r.key, r.value); if (readStored(r.key) === r.value) pending.delete(r.key) })
  cleared.forEach(k => { delete base[k]; delete baseIds[k] })
  saveBase()
  saveBaseIds()
  cleared.forEach(k => readStored(k) === null && pending.delete(k))
  savePending()
  setStatus(pending.size ? 'saving' : 'idle')
}

const scheduleFlush = () => {
  clearTimeout(flushTimer)
  flushTimer = setTimeout(flush, 800)
}

const markDirty = (key: string) => {
  pending.add(key)
  savePending()
}

onWrite(key => {
  if (!userId || !(SYNCED_KEYS as readonly string[]).includes(key)) return
  markDirty(key)
  scheduleFlush()
})

// ดึงข้อมูลจาก server มาแทนของในเครื่อง (server เป็นตัวจริง) ยกเว้น key ที่ยังส่งไม่สำเร็จ
// และครั้งแรกที่เครื่องนี้ยังไม่มีเจ้าของ: รวมข้อมูลเดิมในเครื่องขึ้นไปด้วย
async function pull(migrate: boolean) {
  const { data, error } = await supabase.from('user_data').select('key, value, updated_at')
  if (error) throw error
  const remote = new Map(data.map(r => [r.key as string, r.value as unknown]))
  for (const r of data) if (!pending.has(r.key as string)) { base[r.key as string] = r.updated_at as string; setBaseIds(r.key as string, r.value) }
  saveBase()
  saveBaseIds()

  for (const key of SYNCED_KEYS) {
    if (pending.has(key)) continue
    const local = readStored(key)
    const server = remote.get(key)
    if (migrate && local !== undefined) {
      hydrate(key, server === undefined ? local : mergeValues(key, local, server))
      markDirty(key)
    } else if (server !== undefined && server !== null) {
      hydrate(key, server)
    } else if (local !== undefined && local !== null) {
      markDirty(key)
    }
  }
  await flush()
}

export async function startSync(uid: string) {
  const owner = readStored(OWNER_KEY)
  if (owner && owner !== uid) {
    clearKeys([...SYNCED_KEYS])
    pending.clear()
    savePending()
  }
  userId = uid
  // เครื่องนี้มีข้อมูลของคนนี้อยู่แล้ว → เปิดแอปทันทีจากข้อมูลในเครื่อง แล้วซิงก์เบื้องหลัง
  // (ไม่มีเน็ต/เน็ตช้าก็ใช้งานได้ ข้อมูลที่ยังส่งไม่ได้อยู่ใน pendingKeys และส่งเมื่อกลับมาออนไลน์)
  // pull ข้าม key ที่ค้างส่ง จึงไม่ทับสิ่งที่ผู้ใช้แก้ระหว่างรอ
  if (owner === uid) {
    void refresh().catch(() => setStatus('offline'))
    return
  }
  await flush()
  await pull(!owner)
  hydrate(OWNER_KEY, uid)
  void syncPhotos().catch(() => {})
  void sendErrors()
}

export async function refresh() {
  if (!userId) return
  await flush()
  if (pending.size === 0) await pull(false)
  void syncPhotos().catch(() => {})
  void sendErrors()
}

// คืน false ถ้ายังมีข้อมูลค้างที่ส่งขึ้น server ไม่ได้ (เช่น ออฟไลน์) และไม่ได้สั่ง force
// หยุดซิงก์เท่านั้น ล้างข้อมูลในเครื่องด้วย clearSyncedData() หลังออกจากระบบแล้ว
// (ถ้าล้างก่อน หน้าแอปที่ยังเปิดอยู่จะเห็น onboarded หายแล้วขึ้นแบบสอบถามตอนเริ่มระหว่างรอออกจากระบบ)
export async function stopSync(force = false) {
  await flush()
  if (pending.size && !force) return false
  userId = null
  pending.clear()
  return true
}

export function clearSyncedData() {
  for (const k of Object.keys(base)) delete base[k]
  for (const k of Object.keys(baseIds)) delete baseIds[k]
  clearKeys([...SYNCED_KEYS, OWNER_KEY, PENDING_KEY, BASE_KEY, BASE_IDS_KEY])
}

// ---------- backup ----------

export function exportData() {
  return { app: 'exercise-plan', version: 1, exportedAt: new Date().toISOString(), data: Object.fromEntries(SYNCED_KEYS.map(k => [k, readStored(k) ?? null])) }
}

export function importData(json: unknown) {
  const d = (json as { app?: string; data?: Record<string, unknown> })
  if (d?.app !== 'exercise-plan' || !d.data) throw new Error('ไม่ใช่ไฟล์ backup ของ Kao')
  for (const key of SYNCED_KEYS) {
    if (d.data[key] === undefined || d.data[key] === null) continue
    hydrate(key, d.data[key])
    markDirty(key)
  }
  void flush()
}

// state ของโมดูลนี้ (userId, คิว) หายถ้า Vite HMR โหลดแค่ไฟล์นี้ใหม่ → ให้รีโหลดทั้งหน้าแทน
if (import.meta.hot) import.meta.hot.accept(() => window.location.reload())

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => void refresh().catch(() => setStatus('offline')))
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void flush()
    else void refresh().catch(() => setStatus('offline'))
  })
}
