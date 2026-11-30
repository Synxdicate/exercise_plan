import { gymWeek, parkWeek, type Block, type Day, type Exercise } from './workouts'
import { guides, type Step } from '../lib/guide'
import { homeAlt, libEx } from './library'
import { sessionMinutes } from '../lib/workoutTime'

export type ProgramId = 'physique' | 'strength' | 'start' | 'mini' | 'base' | 'five' | 'ten' | 'half' | 'full'
type RunProgram = Exclude<ProgramId, 'physique' | 'strength' | 'start' | 'mini'>
export type Mode = 'gym' | 'park' | 'home'
// แผนเขียนไว้สองแบบ (ยิม/สวน) ที่บ้านแปลงจากแบบสวนใน homeWeek
type Venue = 'gym' | 'park'
export type LocationPref = Mode | 'mix'
/** ระดับโปรแกรมฮาล์ฟ/ฟูล: finish = วิ่งให้จบ (ตารางเดิม), time = ทำเวลา (ปริมาณ/วิ่งยาวมากขึ้น) */
export type Tier = 'finish' | 'time'

// ongoing = ไม่มีวันจบ วนรอบตามสัปดาห์ในปฏิทิน (weeks = ความยาวรอบ)
export const programs: Record<ProgramId, { name: string; short: string; weeks: number; raceKm?: number; ongoing?: boolean; summary: string }> = {
  physique: { name: 'หุ่นลีนแบบนักกีฬา', short: 'หุ่น', weeks: 12, summary: 'เวท 3 วัน + วิ่ง 2 วัน เน้นสร้างกล้ามและลดไขมัน' },
  start: { name: 'เริ่มวิ่ง (วิ่งสลับเดิน)', short: 'เริ่มวิ่ง', weeks: 9, summary: 'วิ่งสลับเดิน 3 วัน + เวทเบา 2 วัน จนวิ่งต่อเนื่อง 30 นาทีได้' },
  mini: { name: 'มินิมาราธอน 10.5 กม. (มือใหม่)', short: 'มินิ', weeks: 10, raceKm: 10.5, summary: 'วิ่งสลับเดิน → วิ่งต่อเนื่อง 3 วัน + เวทเบา 2 วัน (~11 → 17 กม./สัปดาห์) ใส่วันแข่งได้' },
  base: { name: 'วิ่งต่อเนื่อง (ไม่มีเป้าแข่ง)', short: 'วิ่ง', weeks: 4, ongoing: true, summary: 'วิ่ง 3 วัน + เวท 2 วัน รักษาความฟิต ไม่มีเป้าแข่ง (~12–16 กม./สัปดาห์)' },
  strength: { name: 'เวทอย่างเดียว', short: 'เวท', weeks: 4, ongoing: true, summary: 'เวท 4 วัน ไม่มีวิ่ง สัปดาห์ที่ 4 ของรอบเบาลง' },
  five: { name: '5K เน้นความเร็ว', short: '5K', weeks: 8, raceKm: 5, summary: 'วิ่ง 3–4 วัน เน้น interval ให้ 5K เร็วขึ้น (~12 → 18 กม./สัปดาห์)' },
  ten: { name: '10K', short: '10K', weeks: 12, raceKm: 10, summary: 'วิ่ง 3 → 4 วัน + เวท 2 วัน จนวิ่ง 10 กม.ได้ (~11 → 22 กม./สัปดาห์)' },
  half: { name: 'ฮาล์ฟมาราธอน 21.1 กม.', short: 'ฮาล์ฟ', weeks: 16, raceKm: 21.1, summary: 'วิ่ง 4 วัน + เวท 2 วัน (~16 → 34 กม./สัปดาห์)' },
  full: { name: 'ฟูลมาราธอน 42.2 กม.', short: 'ฟูล', weeks: 18, raceKm: 42.2, summary: 'วิ่ง 4 วัน + เวท 2 วัน (~36 → 60 กม./สัปดาห์)' },
}

// ---------- วิ่ง ----------

type Q = { km: number; kind: 'tempo' | 'interval' | 'easy'; title: string; how: string; guide: Step[] }
type RunWeek = { easyA: number; q: Q; easyB: number; long: number; note?: string }

const fartlek = (km: number): Q => ({ km, kind: 'interval', title: 'Fartlek', how: 'วิ่งเบา สลับเร่ง 1 นาที × 6 ครั้ง (เร่งแบบเหนื่อย ~7/10 แล้วกลับมาเบา)', guide: guides.fartlek() })
const strides = (km: number): Q => ({ km, kind: 'easy', title: 'Easy + Strides', how: 'วิ่งเบา แล้วปิดท้าย Strides 6 × 20 วิ (เร่งลื่น ๆ ไม่สุดแรง เดินกลับ)', guide: guides.strides(km) })
const tempo = (km: number, min: string): Q => ({ km, kind: 'tempo', title: `Tempo ${min} นาที`, how: `วอร์ม 2 กม. → Tempo ${min} นาที (เหนื่อยแต่คุมได้ ~7/10 พูดได้เป็นคำ ๆ) → คูลดาวน์`, guide: guides.tempo(min) })
const reps = (km: number, set: string): Q => ({ km, kind: 'interval', title: `Interval ${set}`, how: `วอร์ม 2 กม. → ${set} → คูลดาวน์ (ช่วงเร็ว ~เพซ 5K, ช่วงพักจ็อกเบา)`, guide: guides.reps(set) })
const pace = (km: number, set: string, label: string): Q => ({ km, kind: 'tempo', title: `${label} ${set}`, how: `วอร์ม 2 กม. → ${set} ที่${label} พักจ็อก 2 นาที → คูลดาวน์`, guide: guides.pace(set, label) })

// ปริมาณเพิ่มทีละน้อย มีสัปดาห์ลด (cutback) ทุก 3–4 สัปดาห์ และ taper ก่อนแข่ง
// วิ่งยาวแต่ละครั้งยาวกว่าครั้งที่ยาวที่สุดใน 30 วันก่อนหน้าไม่เกิน 10% (Frandsen 2025: เกิน 10% เสี่ยงบาดเจ็บ ~1.6 เท่า)
// — ยกเว้นวันแข่ง ทดสอบใน programs.test.ts
// easyB = 0 → วันเสาร์เป็นวันพัก (ช่วงแรกของ 10K วิ่ง 3 วันเท่ากับที่วิ่งอยู่เดิม)
// วิ่งต่อเนื่อง: ระดับใกล้กับที่วิ่งอยู่ (2.5–5 กม. × 3) ขยับเล็กน้อย 3 สัปดาห์ แล้วลด 1 สัปดาห์ วนไปเรื่อย ๆ
const baseWeeks: RunWeek[] = [
  { easyA: 4, q: fartlek(4), easyB: 0, long: 5.5 },
  { easyA: 4, q: tempo(5, '2×5'), easyB: 0, long: 6 },
  { easyA: 4, q: reps(5, '5 × 800 ม. / จ็อก 2 นาที'), easyB: 0, long: 6.5 },
  { easyA: 3, q: strides(4), easyB: 0, long: 5, note: 'สัปดาห์ลดปริมาณ ให้ร่างกายปรับตัว ก่อนเริ่มรอบใหม่' },
]

// 5K เน้นความเร็ว: งาน interval สั้น (400–800 ม.) + tempo ปริมาณรวมไม่สูง จบด้วยวิ่ง 5K เต็มที่ (เป็นการทดสอบได้ด้วย)
const fiveWeeks: RunWeek[] = [
  { easyA: 3, q: reps(4, '6 × 400 ม. / จ็อก 2 นาที'), easyB: 0, long: 5 },
  { easyA: 3, q: tempo(4, '2×5'), easyB: 2, long: 5 },
  { easyA: 3, q: reps(5, '8 × 400 ม. / จ็อก 1.5 นาที'), easyB: 2, long: 5.5 },
  { easyA: 3, q: strides(3), easyB: 2, long: 5, note: 'สัปดาห์ลดปริมาณ ให้ร่างกายปรับตัว' },
  { easyA: 3, q: reps(5, '6 × 800 ม. / จ็อก 2 นาที'), easyB: 3, long: 6 },
  { easyA: 4, q: tempo(5, '20'), easyB: 3, long: 6.5, note: 'สัปดาห์พีค' },
  { easyA: 3, q: pace(4, '3 × 1 กม.', 'เพซ 5K'), easyB: 2, long: 5, note: 'Taper: ลดระยะ คงความเร็วไว้' },
  { easyA: 3, q: strides(3), easyB: 0, long: 5, note: 'สัปดาห์วิ่ง 5K! ออกตัวอย่ารีบ แล้วค่อยเร่ง' },
]

const tenWeeks: RunWeek[] = [
  { easyA: 3, q: fartlek(3), easyB: 0, long: 5 },
  { easyA: 3, q: tempo(4, '2×5'), easyB: 0, long: 5.5 },
  { easyA: 3, q: strides(3), easyB: 0, long: 5, note: 'สัปดาห์ลดปริมาณ ให้ร่างกายปรับตัว' },
  { easyA: 3, q: reps(4, '6 × 1 นาที / จ็อก 2 นาที'), easyB: 2, long: 6, note: 'เริ่มวิ่ง 4 วัน วันเสาร์วิ่งสั้น ๆ เบามาก' },
  { easyA: 3, q: tempo(4, '15'), easyB: 3, long: 6.5 },
  { easyA: 4, q: reps(5, '5 × 800 ม. / จ็อก 2 นาที'), easyB: 3, long: 7 },
  { easyA: 3, q: strides(4), easyB: 3, long: 6, note: 'สัปดาห์ลดปริมาณ' },
  { easyA: 4, q: tempo(5, '20'), easyB: 3, long: 7.5 },
  { easyA: 4, q: pace(6, '3 × 2 กม.', 'เพซ 10K'), easyB: 4, long: 8 },
  { easyA: 4, q: reps(6, '5 × 1 กม. / จ็อก 2 นาที'), easyB: 4, long: 8.5, note: 'สัปดาห์พีค' },
  { easyA: 3, q: pace(4, '2 × 1 กม.', 'เพซ 10K'), easyB: 3, long: 6, note: 'Taper: ลดระยะ คงความเร็วไว้' },
  { easyA: 3, q: strides(3), easyB: 0, long: 10, note: 'สัปดาห์แข่ง! วิ่งเบาให้ขาสด นอนให้พอ' },
]

const halfWeeks: RunWeek[] = [
  { easyA: 3, q: fartlek(3), easyB: 3, long: 7.5 },
  { easyA: 3, q: fartlek(4), easyB: 3, long: 8 },
  { easyA: 4, q: tempo(4, '2×5'), easyB: 3, long: 8.5 },
  { easyA: 3, q: strides(3), easyB: 3, long: 7, note: 'สัปดาห์ลดปริมาณ ให้ร่างกายปรับตัว' },
  { easyA: 4, q: tempo(5, '2×8'), easyB: 4, long: 9 },
  { easyA: 4, q: reps(5, '6 × 1 นาที / จ็อก 2 นาที'), easyB: 4, long: 9.5 },
  { easyA: 5, q: tempo(6, '20'), easyB: 4, long: 10 },
  { easyA: 4, q: strides(4), easyB: 3, long: 8, note: 'สัปดาห์ลดปริมาณ' },
  { easyA: 5, q: reps(6, '5 × 800 ม. / จ็อก 2 นาที'), easyB: 5, long: 11 },
  { easyA: 5, q: tempo(7, '25'), easyB: 5, long: 12 },
  { easyA: 5, q: pace(7, '2 × 3 กม.', 'เพซฮาล์ฟ'), easyB: 5, long: 13 },
  { easyA: 4, q: strides(5), easyB: 4, long: 10.5, note: 'สัปดาห์ลดปริมาณ' },
  { easyA: 6, q: tempo(8, '30'), easyB: 5, long: 14 },
  { easyA: 6, q: pace(8, '3 × 3 กม.', 'เพซฮาล์ฟ'), easyB: 5, long: 15, note: 'สัปดาห์พีค ระยะยาวที่สุดของโปรแกรม' },
  { easyA: 5, q: pace(6, '2 × 2 กม.', 'เพซฮาล์ฟ'), easyB: 4, long: 11, note: 'Taper: ลดระยะ คงความเร็วไว้' },
  { easyA: 4, q: strides(4), easyB: 3, long: 21.1, note: 'สัปดาห์แข่ง! นอนให้พอ กินคาร์บเพิ่ม 1–2 วันก่อนแข่ง' },
]

const fullWeeks: RunWeek[] = [
  { easyA: 6, q: tempo(8, '20'), easyB: 6, long: 16 },
  { easyA: 6, q: reps(8, '6 × 800 ม. / จ็อก 2 นาที'), easyB: 6, long: 17.5 },
  { easyA: 7, q: pace(9, '6 กม.', 'เพซมาราธอน'), easyB: 6, long: 19 },
  { easyA: 5, q: strides(6), easyB: 5, long: 15, note: 'สัปดาห์ลดปริมาณ' },
  { easyA: 7, q: tempo(10, '25'), easyB: 7, long: 20.5 },
  { easyA: 7, q: reps(10, '5 × 1 กม. / จ็อก 2 นาที'), easyB: 7, long: 22.5 },
  { easyA: 8, q: pace(11, '8 กม.', 'เพซมาราธอน'), easyB: 7, long: 24.5 },
  { easyA: 6, q: strides(6), easyB: 6, long: 19, note: 'สัปดาห์ลดปริมาณ' },
  { easyA: 8, q: tempo(11, '30'), easyB: 8, long: 26.5 },
  { easyA: 8, q: pace(12, '10 กม.', 'เพซมาราธอน'), easyB: 8, long: 29 },
  { easyA: 6, q: strides(8), easyB: 6, long: 23, note: 'สัปดาห์ลดปริมาณ' },
  { easyA: 8, q: tempo(12, '35'), easyB: 8, long: 31.5 },
  { easyA: 8, q: pace(13, '12 กม.', 'เพซมาราธอน'), easyB: 8, long: 26 },
  { easyA: 8, q: reps(12, '6 × 1 กม. / จ็อก 2 นาที'), easyB: 8, long: 32, note: 'สัปดาห์พีค ซ้อมกินเจล/น้ำระหว่างวิ่งยาว' },
  { easyA: 6, q: strides(8), easyB: 6, long: 22, note: 'สัปดาห์ลดปริมาณ' },
  { easyA: 7, q: pace(10, '8 กม.', 'เพซมาราธอน'), easyB: 7, long: 24, note: 'Taper เริ่ม: ลดปริมาณ ~20%' },
  { easyA: 6, q: pace(8, '5 กม.', 'เพซมาราธอน'), easyB: 5, long: 16, note: 'Taper: ลดปริมาณ ~40%' },
  { easyA: 5, q: strides(5), easyB: 3, long: 42.2, note: 'สัปดาห์แข่ง! กินคาร์บ 8–10 ก./กก. 1–2 วันก่อนแข่ง' },
]

// ---------- ระดับ "ทำเวลา" (ฮาล์ฟ/ฟูล) ----------
// เวลาจบสัมพันธ์กับปริมาณซ้อม: ระยะต่อสัปดาห์ วิ่งยาวที่สุด และจำนวนครั้งที่วิ่ง ≥32 กม. (Doherty 2020 meta-analysis)
// ฮาล์ฟ: ซ้อม >32 กม./สัปดาห์ และวิ่งยาว >21 กม. จบเร็วกว่า ฟูล: <40 กม./สัปดาห์ หรือวิ่งยาว <25 กม. จบช้ากว่า >65 กม. เร็วกว่า (Fokkema 2020)
// วันหนักเป็น tempo / interval ช่วงสั้น ที่เหลือวิ่งเบา (Casado 2021, Muñoz 2014) ยังคุมเพิ่มทีละ ≤20% และวิ่งยาว ≤110% เหมือนตารางเดิม
// เริ่มได้เมื่อเคยวิ่งยาวถึงระยะสัปดาห์แรกแล้ว (TIER_ENTRY)
const halfTimeWeeks: RunWeek[] = [
  { easyA: 5, q: fartlek(6), easyB: 5, long: 10 },
  { easyA: 5, q: tempo(6, '2×8'), easyB: 5, long: 11 },
  { easyA: 6, q: reps(7, '6 × 800 ม. / จ็อก 2 นาที'), easyB: 5, long: 12 },
  { easyA: 4, q: strides(5), easyB: 4, long: 9, note: 'สัปดาห์ลดปริมาณ ให้ร่างกายปรับตัว' },
  { easyA: 6, q: tempo(7, '20'), easyB: 6, long: 13 },
  { easyA: 6, q: reps(8, '5 × 1 กม. / จ็อก 2 นาที'), easyB: 6, long: 14 },
  { easyA: 7, q: pace(8, '2 × 3 กม.', 'เพซฮาล์ฟ'), easyB: 6, long: 15 },
  { easyA: 5, q: strides(6), easyB: 5, long: 11, note: 'สัปดาห์ลดปริมาณ' },
  { easyA: 7, q: tempo(9, '25'), easyB: 7, long: 16 },
  { easyA: 7, q: reps(9, '6 × 1 กม. / จ็อก 2 นาที'), easyB: 7, long: 17 },
  { easyA: 8, q: pace(10, '3 × 3 กม.', 'เพซฮาล์ฟ'), easyB: 7, long: 18 },
  { easyA: 6, q: strides(6), easyB: 5, long: 13, note: 'สัปดาห์ลดปริมาณ' },
  { easyA: 8, q: tempo(10, '30'), easyB: 7, long: 19 },
  { easyA: 8, q: pace(10, '2 × 5 กม.', 'เพซฮาล์ฟ'), easyB: 7, long: 20, note: 'สัปดาห์พีค ระยะยาวที่สุดของโปรแกรม' },
  { easyA: 6, q: pace(7, '2 × 2 กม.', 'เพซฮาล์ฟ'), easyB: 5, long: 13, note: 'Taper: ลดระยะ คงความเร็วไว้' },
  { easyA: 4, q: strides(4), easyB: 3, long: 21.1, note: 'สัปดาห์แข่ง! นอนให้พอ กินคาร์บเพิ่ม 1–2 วันก่อนแข่ง' },
]

const fullTimeWeeks: RunWeek[] = [
  { easyA: 8, q: tempo(10, '20'), easyB: 7, long: 20 },
  { easyA: 8, q: reps(10, '6 × 800 ม. / จ็อก 2 นาที'), easyB: 8, long: 21.5 },
  { easyA: 9, q: pace(11, '8 กม.', 'เพซมาราธอน'), easyB: 8, long: 23 },
  { easyA: 7, q: strides(8), easyB: 6, long: 18, note: 'สัปดาห์ลดปริมาณ' },
  { easyA: 9, q: tempo(12, '25'), easyB: 9, long: 25 },
  { easyA: 10, q: reps(12, '5 × 1 กม. / จ็อก 2 นาที'), easyB: 9, long: 27 },
  { easyA: 10, q: pace(13, '10 กม.', 'เพซมาราธอน'), easyB: 10, long: 29 },
  { easyA: 8, q: strides(8), easyB: 7, long: 22, note: 'สัปดาห์ลดปริมาณ' },
  { easyA: 11, q: tempo(13, '30'), easyB: 10, long: 31 },
  { easyA: 11, q: pace(14, '12 กม.', 'เพซมาราธอน'), easyB: 10, long: 32 },
  { easyA: 11, q: reps(14, '6 × 1 กม. / จ็อก 2 นาที'), easyB: 10, long: 33 },
  { easyA: 8, q: strides(8), easyB: 7, long: 24, note: 'สัปดาห์ลดปริมาณ' },
  { easyA: 11, q: tempo(14, '35'), easyB: 11, long: 32 },
  { easyA: 12, q: pace(15, '14 กม.', 'เพซมาราธอน'), easyB: 10, long: 28 },
  { easyA: 12, q: reps(14, '6 × 1 กม. / จ็อก 2 นาที'), easyB: 10, long: 34, note: 'สัปดาห์พีค ซ้อมกินเจล/น้ำระหว่างวิ่งยาว' },
  { easyA: 8, q: pace(11, '10 กม.', 'เพซมาราธอน'), easyB: 8, long: 24, note: 'Taper เริ่ม: ลดปริมาณ ~20%' },
  { easyA: 7, q: pace(9, '5 กม.', 'เพซมาราธอน'), easyB: 6, long: 16, note: 'Taper: ลดปริมาณ ~40%' },
  { easyA: 5, q: strides(5), easyB: 3, long: 42.2, note: 'สัปดาห์แข่ง! กินคาร์บ 8–10 ก./กก. 1–2 วันก่อนแข่ง' },
]

/** โปรแกรมที่มีระดับ "ทำเวลา" และวิ่งยาวที่ต้องเคยทำได้ก่อนเลือก (= วิ่งยาวสัปดาห์แรกของตารางทำเวลา) */
export const TIER_ENTRY: Partial<Record<ProgramId, number>> = { half: 10, full: 20 }
export const hasTier = (p: ProgramId) => p in TIER_ENTRY
export const tierSummary: Partial<Record<ProgramId, { th: string; en: string }>> = {
  half: { th: 'วิ่ง 4 วัน (~26 → 45 กม./สัปดาห์) วิ่งยาวถึง 20 กม.', en: 'Run 4 days (~26 → 45 km/week), long runs up to 20 km' },
  full: { th: 'วิ่ง 4 วัน (~45 → 70 กม./สัปดาห์) วิ่งยาว ≥32 กม. 4 ครั้ง', en: 'Run 4 days (~45 → 70 km/week), four long runs of 32 km or more' },
}

// วิ่งนานเกิน ~75–90 นาที ควรเติมคาร์บระหว่างวิ่ง 30–60 ก./ชม. (ACSM 2016, Jeukendrup 2014)
// มือใหม่วิ่งมินิราว 1.5–2 ชม. วิ่งยาวช่วงท้าย (~70–85 นาที) ใช้ซ้อมดื่ม/กินแบบวันแข่ง (Jeukendrup 2017: ลำไส้ฝึกได้)
const gutNote = 'ซ้อมดื่มน้ำ/เกลือแร่ (และเจล ถ้าจะใช้วันแข่ง) ระหว่างวิ่งยาวนี้ แบบเดียวกับที่จะทำวันแข่ง ท้องปรับตัวได้ด้วยการซ้อม วันแข่งไม่ใช้ของใหม่'
// สัปดาห์ 7–8 ของมินิ: ซ้อมใหญ่วันแข่ง (ข้อแนะนำเชิงปฏิบัติ "วันแข่งไม่ใช้ของใหม่")
const rehearsalNote = 'ซ้อมใหญ่วันแข่ง: ใส่รองเท้า/ชุดที่จะใช้จริง ออกตัวด้วยเพซที่ตั้งใจใช้วันแข่ง (ไม่เร็วกว่านั้น) และลองจังหวะวิ่ง 8 นาที / เดิน 1 นาทีเหมือนแผนวันแข่ง'
const fuelNote = 'วิ่งนานเกิน ~75 นาที: พกเจล/เครื่องดื่มเกลือแร่ เติมคาร์บ 30–60 ก./ชม. (เจล 1 ซองทุก 30–40 นาที) และซ้อมกินแบบนี้ก่อนวันแข่ง'
const runDay = (key: string, day: string, title: string, km: number, runKind: Day['runKind'], how: string, note?: string, guide?: Step[]): Day => ({
  key, day, title, type: 'run', duration: `${km} กม.`, targetKm: km, runKind, guide,
  note: km >= 14 && (runKind === 'long' || runKind === 'race') ? [note, fuelNote].filter(Boolean).join(' · ') : note,
  exercises: [{ name: title, th: how, sets: '1', reps: `${km} กม.`, rest: '-', cue: how, video: `${title} running workout how to` }],
})

// ---------- เวทสำหรับนักวิ่ง: 2 วัน/สัปดาห์ หนักพอรักษากล้าม แต่ไม่ล้าจนกระทบการวิ่ง ----------

const ex = (name: string, th: string, sets: string, reps: string, rest: string, cue: string, video: string, extra: Partial<Exercise> = {}): Exercise =>
  ({ name, th, sets, reps, rest, cue, video, ...extra })

const runnerStrength: Record<Venue, [Exercise[], Exercise[]]> = {
  gym: [
    [
      ex('Back Squat', 'สควอทบาร์หลัง', '3', '5', '2–3 นาที', 'หนักแต่เหลือแรง 2–3 ครั้ง ไม่เล่นจนหมด', 'Jeff Nippard how to squat', { easier: 'Goblet squat' }),
      ex('Bench Press', 'ดันบาร์นอนราบ', '3', '6–8', '2 นาที', 'บีบสะบัก เท้าวางแน่น', 'Jeff Nippard how to bench press'),
      ex('Pull-up', 'ดึงข้อ', '3', '5–8', '2 นาที', 'ไม่เหวี่ยงตัว', 'how to do your first pull up progression', { easier: 'Lat pulldown' }),
      ex('Single-leg RDL', 'เดดลิฟต์ขาเดียว (ดัมเบล)', '2', '8 / ข้าง', '90 วิ', 'สะโพกตรง ช่วยการทรงตัวและต้นขาหลังของนักวิ่ง', 'single leg romanian deadlift form'),
      ex('Single-leg Calf Raise', 'เขย่งน่องขาเดียว', '3', '12–15 / ข้าง', '60 วิ', 'ลงช้า 3 วิ ช่วยกันเจ็บเอ็นร้อยหวาย', 'single leg calf raise runners'),
      ex('Banded Lateral Walk', 'เดินข้างพันยางยืดเหนือเข่า', '2', '12–15 ก้าว / ข้าง', '45 วิ', 'สะโพกด้านข้างอ่อน → สะโพกตก/เจ็บ IT band ตอนวิ่ง ไม่มียางทำนอนตะแคงยกขาแทน', 'banded lateral walk glute medius', { easier: 'Side-lying Hip Abduction' }),
      ex('Side Plank', 'แพลงก์ด้านข้าง', '2', '30–45 วิ / ข้าง', '45 วิ', 'ลำตัวตรง สะโพกไม่ตก', 'side plank proper form'),
      ex('Short Foot', 'เกร็งอุ้งเท้า (กล้ามในฝ่าเท้า)', '2', '10 / ข้าง', '30 วิ', 'นิ้วเท้าแบนราบกับพื้น ดึงโคนนิ้วโป้งเข้าหาส้นเท้าให้อุ้งเท้าโก่ง ไม่จิกนิ้ว ค้างครั้งละ 5 วิ เริ่มนั่ง ง่ายแล้วยืนสองขา แล้วยืนขาเดียว ฝึกกล้ามในเท้าลดการบาดเจ็บจากวิ่งได้ (Taddei 2020)', 'short foot exercise'),
    ],
    [
      ex('Romanian Deadlift', 'โรมาเนียนเดดลิฟต์', '3', '6–8', '2 นาที', 'หลังตรง บาร์ชิดขา', 'romanian deadlift proper form'),
      ex('Overhead Press', 'ดันบาร์เหนือศีรษะ', '3', '6–8', '2 นาที', 'เกร็งก้นและท้อง', 'how to overhead press proper form'),
      ex('Seated Cable Row', 'ดึงเคเบิลนั่ง', '3', '8–12', '90 วิ', 'ดึงศอกไปหลัง อกยืด', 'seated cable row proper form'),
      ex('Bulgarian Split Squat', 'สควอทขาเดียว เท้าหลังพาดม้านั่ง', '2', '8 / ข้าง', '90 วิ', 'ลงช้า ๆ คุมเข่าไม่บิดเข้าใน', 'bulgarian split squat form'),
      ex('Dips', 'ดิปบาร์คู่', '2', '6–10', '90 วิ', 'ลงจนศอก ~90°', 'how to do dips correctly'),
      ex('Seated Calf Raise', 'นั่งเขย่งน่อง (น่องมัดใน)', '2', '12–15', '60 วิ', 'เข่างอ ~90° ลงช้า น่องมัดใน (soleus) รับแรงตอนวิ่งมากที่สุด', 'seated calf raise form'),
      ex('Dead Bug', 'นอนหงายยืดแขนขาสลับ', '2', '8 / ข้าง', '45 วิ', 'หลังล่างแนบพื้นตลอด', 'dead bug exercise form'),
      ex('Short Foot', 'เกร็งอุ้งเท้า (กล้ามในฝ่าเท้า)', '2', '10 / ข้าง', '30 วิ', 'นิ้วเท้าแบนราบกับพื้น ดึงโคนนิ้วโป้งเข้าหาส้นเท้าให้อุ้งเท้าโก่ง ไม่จิกนิ้ว ค้างครั้งละ 5 วิ เริ่มนั่ง ง่ายแล้วยืนสองขา แล้วยืนขาเดียว ฝึกกล้ามในเท้าลดการบาดเจ็บจากวิ่งได้ (Taddei 2020)', 'short foot exercise'),
    ],
  ],
  park: [
    [
      ex('Bulgarian Split Squat', 'สควอทขาเดียว เท้าหลังพาดม้านั่ง', '3', '8–12 / ข้าง', '90 วิ', 'ลงช้า 3 วิ', 'bulgarian split squat form'),
      ex('Push-up', 'วิดพื้น', '3', '8–15', '90 วิ', 'ลำตัวตรง', 'FitnessFAQs push up progression', { harder: 'Decline / Archer push-up' }),
      ex('Pull-up', 'ดึงข้อ', '3', '4–8', '2 นาที', 'ทำไม่ได้ใช้ Negative', 'pull up progression for beginners calisthenics', { easier: 'Negative pull-up' }),
      ex('Single-leg Glute Bridge', 'ยกสะโพกขาเดียว', '2', '12 / ข้าง', '60 วิ', 'บีบก้นค้าง 1 วิ', 'single leg glute bridge form'),
      ex('Single-leg Calf Raise', 'เขย่งน่องขาเดียว (บนขอบบันได)', '3', '12–15 / ข้าง', '60 วิ', 'ลงช้า 3 วิ', 'single leg calf raise runners'),
      // สวน: ไม่ต้องใช้อุปกรณ์ มียางยืดเปลี่ยนเป็น Banded Lateral Walk ได้
      ex('Side-lying Hip Abduction', 'นอนตะแคงยกขา (สะโพกด้านข้าง)', '2', '15–20 / ข้าง', '45 วิ', 'สะโพกด้านข้างอ่อน → สะโพกตก/เจ็บ IT band ตอนวิ่ง ขาบนตรง ยกช้า ค้าง 1 วิ', 'side lying hip abduction form', { harder: 'Banded Lateral Walk (ยางยืด)' }),
      ex('Side Plank', 'แพลงก์ด้านข้าง', '2', '30–45 วิ / ข้าง', '45 วิ', 'สะโพกไม่ตก', 'side plank proper form'),
      ex('Short Foot', 'เกร็งอุ้งเท้า (กล้ามในฝ่าเท้า)', '2', '10 / ข้าง', '30 วิ', 'นิ้วเท้าแบนราบกับพื้น ดึงโคนนิ้วโป้งเข้าหาส้นเท้าให้อุ้งเท้าโก่ง ไม่จิกนิ้ว ค้างครั้งละ 5 วิ เริ่มนั่ง ง่ายแล้วยืนสองขา แล้วยืนขาเดียว ฝึกกล้ามในเท้าลดการบาดเจ็บจากวิ่งได้ (Taddei 2020)', 'short foot exercise'),
    ],
    [
      ex('Pistol Squat progression', 'ฝึกสควอทขาเดียว (นั่งลงม้านั่ง)', '3', '5–8 / ข้าง', '90 วิ', 'ค่อย ๆ ลดความสูงม้านั่ง', 'pistol squat progression beginner'),
      ex('Pike Push-up', 'วิดพื้นสะโพกสูง', '3', '6–10', '90 วิ', 'ศีรษะลงหน้ามือ', 'pike push up tutorial'),
      ex('Australian Row', 'ดึงตัวบาร์ต่ำ', '3', '8–12', '90 วิ', 'ตัวตรง ดึงอกแตะบาร์', 'australian pull up inverted row form'),
      ex('Single-leg RDL', 'เดดลิฟต์ขาเดียว (ตัวเปล่า)', '2', '10 / ข้าง', '60 วิ', 'ช้า ๆ คุมการทรงตัว', 'single leg romanian deadlift form'),
      ex('Dips', 'ดิปบาร์คู่', '2', '6–10', '90 วิ', 'ลงจนศอก ~90°', 'dips progression beginner calisthenics'),
      ex('Bent-knee Calf Raise', 'เขย่งน่องงอเข่า (น่องมัดใน)', '2', '15', '60 วิ', 'งอเข่าเล็กน้อยตลอด ลงช้า 3 วิ', 'bent knee calf raise soleus'),
      ex('Hollow Body Hold', 'นอนเกร็งท้องทรงเรือ', '2', '20–40 วิ', '45 วิ', 'หลังล่างแนบพื้น', 'hollow body hold tutorial'),
      ex('Short Foot', 'เกร็งอุ้งเท้า (กล้ามในฝ่าเท้า)', '2', '10 / ข้าง', '30 วิ', 'นิ้วเท้าแบนราบกับพื้น ดึงโคนนิ้วโป้งเข้าหาส้นเท้าให้อุ้งเท้าโก่ง ไม่จิกนิ้ว ค้างครั้งละ 5 วิ เริ่มนั่ง ง่ายแล้วยืนสองขา แล้วยืนขาเดียว ฝึกกล้ามในเท้าลดการบาดเจ็บจากวิ่งได้ (Taddei 2020)', 'short foot exercise'),
    ],
  ],
}

// ท่อนบนเพิ่มสำหรับเป้าหมายหุ่น: เวทท่อนบนแทบไม่รบกวนการวิ่ง ที่รบกวนคือเวทขา (Wilson 2012)
// กล้ามโตต้อง ~10 เซ็ต/กล้าม/สัปดาห์ขึ้นไป (Schoenfeld 2017) ท่าหลักของ A+B ให้อก/หลังแค่ ~5–6 เซ็ต จึงเพิ่มท่าละ 2 เซ็ต ไม่แตะเวทขา
// ใส่เฉพาะโปรแกรมแข่ง/วิ่งพื้นฐาน (มือใหม่ start/mini ยังไม่ใส่) และงดช่วง taper
const fromLib = (name: string, sets: string, reps: string, rest: string): Exercise => {
  const l = libEx(name)!
  return ex(l.name, l.th, sets, reps, rest, l.cue, l.video)
}
// ทำสลับกันเป็นซูเปอร์เซ็ต: ลดเวลาโดยไม่เสียปริมาณ แรง หรือการโตของกล้าม (Zhang 2025) พักหลังครบรอบ 90 วิ
// กล้ามแต่ละมัดจึงได้พักเกิน 90 วิ ซึ่งพักนานกว่านั้นไม่ได้ช่วยให้โตเพิ่ม (Singer 2024)
const superset = (tag: string, list: Exercise[]) => list.map(e => ({ ...e, pair: tag, rest: '90 วิ' }))
const upperExtra: Record<Venue, [Exercise[], Exercise[]]> = {
  gym: [
    superset('upA', [fromLib('Incline DB Press', '2', '8–12', '90 วิ'), fromLib('DB Curl', '2', '10–12', '60 วิ'), fromLib('Lateral Raise', '2', '12–15', '60 วิ')]),
    superset('upB', [fromLib('Lat Pulldown', '2', '10–12', '90 วิ'), fromLib('Overhead Triceps Extension', '2', '10–15', '60 วิ'), fromLib('Face Pull', '2', '12–15', '60 วิ')]),
  ],
  park: [
    superset('upA', [fromLib('Australian Row', '2', '8–12', '90 วิ'), fromLib('Pike Push-up', '2', '6–10', '90 วิ')]),
    superset('upB', [fromLib('Diamond Push-up', '2', '8–12', '90 วิ'), fromLib('Prone Y-T-W Raise', '2', '8 / ท่า', '45 วิ')]),
  ],
}

// ลำดับในวันเวทนักวิ่ง: กระโดดก่อนตอนขายังสด (แรงเด้งลดลงเมื่อกล้ามล้า) → ท่าหลักหนัก → ท่อนบนเสริม → ท่ากันเจ็บที่เบาและล้าได้
const PLYO = new Set(['Pogo Jumps'])
const PREHAB = new Set(['Single-leg Calf Raise', 'Seated Calf Raise', 'Bent-knee Calf Raise', 'Isometric Calf Hold', 'Banded Lateral Walk', 'Side-lying Hip Abduction', 'Side Plank', 'Dead Bug', 'Hollow Body Hold', 'Nordic Curl', 'Single-leg Glute Bridge', 'Short Foot'])
const ORDER: Block[] = ['plyo', 'main', 'upper', 'prehab']
function arrange(list: Exercise[], upper: Exercise[] = []): Exercise[] {
  const tag = (e: Exercise, b: Block): Exercise => ({ ...e, block: b })
  const all = [...list.map(e => tag(e, PLYO.has(e.name) ? 'plyo' : PREHAB.has(e.name) ? 'prehab' : 'main')), ...upper.map(e => tag(e, 'upper'))]
  return ORDER.flatMap(b => all.filter(e => e.block === b))
}

const calfHold = ex('Isometric Calf Hold', 'ยืนเขย่งค้าง (ฝึกเอ็นร้อยหวาย)', '3', '30–45 วิ / ข้าง', '60 วิ', 'เขย่งขาเดียวครึ่งทาง ค้างนิ่ง เตรียมเอ็นก่อนเริ่มท่ากระโดด ถือดัมเบล/เป้เพิ่มน้ำหนักได้', 'isometric calf raise hold achilles')
const nordic = ex('Nordic Curl', 'นอร์ดิกเคิร์ล (ใช้ยางยืดช่วยพยุงก่อน)', '2', '4–6', '2 นาที', 'เกี่ยวเท้าใต้ม้านั่ง/ให้คนจับ ค่อย ๆ ล้มไปข้างหน้าช้าที่สุด ใช้มือรับ เริ่มด้วยยางยืดคล้องอกกับเสาช่วยพยุง ตะคริวให้หยุด', 'nordic hamstring curl band assisted')

const strengthNote = 'เหลือแรง 2–3 ครั้งทุกเซ็ต ไม่เล่นจนหมดแรง เพื่อไม่ให้ขาล้าก่อนวันวิ่งคุณภาพ'

const tables: Record<RunProgram, RunWeek[]> = { base: baseWeeks, five: fiveWeeks, ten: tenWeeks, half: halfWeeks, full: fullWeeks }
const timeTables: Partial<Record<RunProgram, RunWeek[]>> = { half: halfTimeWeeks, full: fullTimeWeeks }
const tableOf = (program: RunProgram, tier: Tier) => (tier === 'time' && timeTables[program]) || tables[program]

function raceWeek(program: RunProgram, mode: Venue, week: number, tier: Tier): Day[] {
  const table = tableOf(program, tier)
  const w = table[Math.min(Math.max(week, 1), table.length) - 1]
  const last = !!programs[program].raceKm && week === table.length
  const taper = last || (w.note?.startsWith('Taper') ?? false)
  const [r0, r1] = runnerStrength[mode]
  const [u0, u1] = taper || last ? [[], []] : upperExtra[mode]
  // ท่อนบนต่อท้ายท่าหลัก (ฉบับย่อยังเลือกท่าหลักก่อนตามลำดับความสำคัญ)
  const a0 = r0, b0 = r1
  // เอ็นก่อนกระโดด (อ.เอกวิทย์): สัปดาห์ 1–3 เขย่งค้าง (isometric) ให้เอ็นรับโหลด เอ็นปรับตัวกับแรงค้างนาน ๆ (Bohm 2015)
  // แล้วค่อยกระโดดเขย่ง (pogo) ตั้งแต่สัปดาห์ 4 ท่ากระโดดช่วยความประหยัดแรงวิ่งที่ความเร็ว ≤12 กม./ชม. (Llanos-Lagos 2024, Rønnestad & Mujika 2014)
  // การค้างนิ่งไม่ช่วยความประหยัดแรงโดยตรง ใส่ไว้เพื่อเตรียมเอ็นก่อนกระโดดเท่านั้น
  const a = week >= 4 && !taper && !last
    ? [...a0, ex('Pogo Jumps', 'กระโดดเขย่ง (ข้อเท้าแข็ง)', '3', '15–20', '60 วิ', 'เข่าเกือบตรง เด้งด้วยข้อเท้า แตะพื้นสั้นที่สุด เบาและเงียบ เจ็บน่อง/เอ็นร้อยหวายให้หยุด', 'pogo jumps runners')]
    : week < 4 ? [...a0, calfHold] : a0
  // ต้นขาหลังแบบยืดค้าง (eccentric) ตั้งแต่สัปดาห์ 3 ไม่ใส่ช่วง taper — ลดการเจ็บต้นขาหลัง (Al Attar 2017: ศึกษาในนักฟุตบอล)
  const b = week >= 3 && !taper && !last ? [...b0, nordic] : b0
  const lighten = (list: Exercise[]) => (taper ? list.map(e => ({ ...e, sets: '2' })) : list)
  // ขึ้นเนินสั้น ๆ สัปดาห์เว้นสัปดาห์ (ไม่ใส่ในสัปดาห์ลดปริมาณ/taper) วิ่งเร็วขึ้นเนินช่วยความประหยัดแรง (Barnes & Kilding 2015)
  const hillWeek = week % 2 === 0 && !taper && !w.note?.startsWith('สัปดาห์ลด')

  return [
    { key: 'strA', day: 'จันทร์', title: 'เวท A — ทั้งตัว', type: 'strength', duration: `${sessionMinutes(lighten(arrange(a, u0)))} นาที`, note: taper ? `ช่วง taper: ลดเหลือ 2 เซ็ต น้ำหนักเท่าเดิม` : strengthNote, exercises: lighten(arrange(a, u0)) },
    // วิ่งหนักห่างจากเวทขาอย่างน้อย 48 ชม. เวทขาทำให้วิ่งได้แย่ลงได้นาน 6–48 ชม. (Doma 2017)
    runDay('easyA', 'อังคาร', 'Easy run', w.easyA, 'easy', 'วิ่งเบาระดับพูดคุยได้ (โซน E)'),
    runDay('quality', 'พุธ', w.q.title, w.q.km, w.q.kind, w.q.how, undefined, w.q.guide),
    last
      ? { key: 'strB', day: 'พฤหัสบดี', title: 'พัก / เดินเบา ๆ', type: 'rest', duration: '-', note: 'สัปดาห์แข่ง งดเวท ยืดเหยียดเบา ๆ', exercises: [] }
      : { key: 'strB', day: 'พฤหัสบดี', title: 'เวท B — ทั้งตัว', type: 'strength', duration: `${sessionMinutes(lighten(arrange(b, u1)))} นาที`, note: taper ? 'ช่วง taper: ลดเหลือ 2 เซ็ต' : strengthNote, exercises: lighten(arrange(b, u1)) },
    { key: 'rest', day: 'ศุกร์', title: 'พัก', type: 'rest', duration: '-', note: 'พักเต็มวัน ให้ขาสดสำหรับวิ่งเสาร์–อาทิตย์', exercises: [] },
    w.easyB > 0
      ? (hillWeek
        ? runDay('easyB', 'เสาร์', 'Easy run + เนินสั้น', w.easyB, 'easy', 'วิ่งเบา แล้ววิ่งขึ้นเนินสั้น ๆ 6 × 10 วิ (แรงแต่ฟอร์มดี) ชันไม่เกิน ~7% (วิ่งได้ ไม่ใช่ปีน) ลงเนินเดินหรือจ็อกช้า ก้าวสั้น · ไม่มีเนินใช้สะพาน/ทางลาด', undefined, guides.hills(w.easyB))
        : runDay('easyB', 'เสาร์', 'Easy run + Strides', w.easyB, 'easy', 'วิ่งเบา แล้ว Strides 4 × 20 วิ'))
      : { key: 'easyB', day: 'เสาร์', title: 'พัก / เดินเบา ๆ', type: 'rest', duration: '-', note: 'เดิน 20–30 นาที หรือยืดเหยียด', exercises: [] },
    last
      ? runDay('long', 'อาทิตย์', `วันแข่ง ${programs[program].raceKm} กม.`, w.long, 'race', 'ออกตัวช้ากว่าเพซเป้าหมาย 5–10 วิ/กม. ช่วงแรก ดื่มน้ำทุกจุด', w.note)
      : runDay('long', 'อาทิตย์', 'วิ่งยาว (Long run)', w.long, 'long', 'ช้าระดับพูดคุยได้ (โซน E) วิ่งยาวเน้นเวลาบนขา ไม่เน้นความเร็ว'),
  ]
}

// ---------- เริ่มวิ่ง: วิ่งสลับเดิน ----------
// แบบเดียวกับ Couch to 5K (9 สัปดาห์): เวลาบนขาคงที่ ~25–30 นาที ช่วงวิ่งค่อย ๆ ยาวขึ้น ช่วงเดินคือการพัก
// มือใหม่บาดเจ็บง่ายแม้ในโปรแกรมที่ค่อย ๆ เพิ่ม (Buist 2008) เอ็นและกระดูกปรับตัวช้ากว่าหัวใจ จึงไม่เร่งเพซเลย
// แต่ละ session: [นาทีวิ่ง, นาทีเดิน, จำนวนรอบ] หรือรายการช่วงวิ่งต่อเนื่อง
type RunWalk = { run: number; walk: number; reps: number } | { runs: number[]; walk: number }
const startWeeks: { s: RunWalk[]; note?: string }[] = [
  { s: [{ run: 1, walk: 2, reps: 8 }], note: 'วิ่งช้าแค่ไหนก็ได้ ขอให้พูดเป็นประโยคได้ เหนื่อยเกินให้เดินนานขึ้น' },
  { s: [{ run: 2, walk: 2, reps: 6 }] },
  { s: [{ run: 3, walk: 2, reps: 5 }] },
  { s: [{ run: 4, walk: 2, reps: 4 }] },
  { s: [{ run: 5, walk: 2, reps: 4 }] },
  { s: [{ run: 8, walk: 2, reps: 3 }] },
  { s: [{ run: 10, walk: 1.5, reps: 3 }] },
  { s: [{ run: 15, walk: 1.5, reps: 2 }], note: 'ถ้าสัปดาห์ไหนยังหนักไป ทำสัปดาห์เดิมซ้ำได้ ไม่ต้องรีบ' },
  { s: [{ runs: [20, 8], walk: 1.5 }, { runs: [25], walk: 0 }, { runs: [30], walk: 0 }], note: 'สัปดาห์สุดท้าย! วิ่งต่อเนื่อง 30 นาทีได้แล้ว → ไปต่อโปรแกรม 10K' },
]

const runWalkSteps = (rw: RunWalk): { steps: Step[]; runMin: number; longest: number; text: string } => {
  const runs = 'runs' in rw ? rw.runs : Array.from({ length: rw.reps }, () => rw.run)
  const body = runs.flatMap((m, i) => [
    { kind: 'work' as const, sec: m * 60, label: 'วิ่งเบา' },
    ...(i < runs.length - 1 ? [{ kind: 'recover' as const, sec: rw.walk * 60, label: 'เดิน' }] : []),
  ])
  const walk = rw.walk >= 1 ? `${rw.walk} นาที` : `${rw.walk * 60} วิ`
  const text = 'runs' in rw
    ? runs.length > 1 ? `วิ่ง ${runs.join(' นาที / เดิน ' + walk + ' / วิ่ง ')} นาที` : `วิ่งต่อเนื่อง ${runs[0]} นาที`
    : `วิ่ง ${rw.run} นาที / เดิน ${walk} × ${rw.reps}`
  return {
    steps: [{ kind: 'warm', sec: 300, label: 'เดินเร็ววอร์มอัพ' }, ...body, { kind: 'cool', sec: 300, label: 'เดินคูลดาวน์' }],
    runMin: runs.reduce((a, b) => a + b, 0),
    longest: Math.max(...runs),
    text,
  }
}

/** เวลาวิ่ง (ไม่รวมเดิน) และช่วงวิ่งต่อเนื่องที่ยาวที่สุดของแต่ละวันวิ่งในสัปดาห์ ใช้ในเทสต์ */
export const startSessions = (week: number) => {
  const w = startWeeks[Math.min(Math.max(week, 1), startWeeks.length) - 1]
  return [0, 1, 2].map(i => runWalkSteps(w.s[i] ?? w.s[0]))
}

function startWeek(mode: Venue, week: number): Day[] {
  const w = startWeeks[Math.min(Math.max(week, 1), startWeeks.length) - 1]
  const [a, b] = runnerStrength[mode]
  // มือใหม่: เวท 2 เซ็ต ไม่มีกระโดด สร้างความแข็งแรงให้เอ็น/กล้ามรับแรงกระแทกก่อน
  const light = (list: Exercise[]) => list.map(e => ({ ...e, sets: '2' }))
  const note = 'มือใหม่: เลือกน้ำหนักที่เหลือแรง 3–4 ครั้ง ฝึกท่าให้ถูกก่อนเพิ่มน้ำหนัก'
  const rw = (key: string, day: string, i: number): Day => {
    const { steps, runMin, text } = runWalkSteps(w.s[i] ?? w.s[0])
    const total = Math.round(steps.reduce((t, st) => t + (st.sec ?? 0), 0) / 60)
    const how = `เดินเร็ว 5 นาที → ${text} → เดิน 5 นาที (วิ่งช้าระดับพูดเป็นประโยคได้)`
    return {
      key, day, type: 'run', runKind: 'easy', guide: steps, duration: `${total} นาที`, note: w.note,
      title: text.startsWith('วิ่งต่อเนื่อง') ? text : `วิ่งสลับเดิน (วิ่งรวม ${runMin} นาที)`,
      exercises: [{ name: 'Run-walk', th: 'วิ่งสลับเดิน', sets: '1', reps: text, rest: '-', cue: how, video: 'couch to 5k run walk beginner' }],
    }
  }
  return [
    { key: 'strA', day: 'จันทร์', title: 'เวท A — ทั้งตัว', type: 'strength', duration: '35 นาที', note, exercises: light(arrange(a)) },
    rw('rw1', 'อังคาร', 0),
    restDay('rest1', 'พุธ'),
    rw('rw2', 'พฤหัสบดี', 1),
    { key: 'strB', day: 'ศุกร์', title: 'เวท B — ทั้งตัว', type: 'strength', duration: '35 นาที', note, exercises: light(arrange(b)) },
    restDay('rest2', 'เสาร์'),
    rw('rw3', 'อาทิตย์', 2),
  ]
}

// ---------- มินิมาราธอนสำหรับมือใหม่ (10 สัปดาห์) ----------
// เริ่มจากวิ่งสลับเดิน ~5 กม. ไม่มีวันวิ่งหนัก วิ่งยาวเพิ่มทีละ ≤10% (Frandsen 2025) มีสัปดาห์ลดปริมาณและ taper
// วันแข่งวิ่งสลับเดินได้ (10.5 กม. ≈ 1.3 เท่าของวิ่งยาวที่สุด ระยะวันแข่งได้รับยกเว้นกฎ 10%)
// [วิ่งเบา อังคาร/พฤหัส กม., วิ่งยาว กม., นาทีวิ่ง, นาทีเดิน (0 = วิ่งต่อเนื่อง)]
const miniWeeks: { easy: number; long: number; run: number; walk: number; note?: string }[] = [
  { easy: 3, long: 5, run: 3, walk: 1, note: 'วิ่งช้าระดับพูดเป็นประโยคได้ เดินตามจังหวะเสียงนำ ไม่ต้องรอให้เหนื่อยก่อนเดิน' },
  { easy: 3, long: 5.5, run: 4, walk: 1 },
  { easy: 3.5, long: 6, run: 5, walk: 1 },
  { easy: 3, long: 5, run: 5, walk: 1, note: 'สัปดาห์ลดปริมาณ ให้ร่างกายปรับตัว' },
  { easy: 3.5, long: 6.5, run: 8, walk: 1 },
  { easy: 4, long: 7, run: 10, walk: 1 },
  { easy: 4, long: 7.5, run: 15, walk: 1 },
  { easy: 4.5, long: 8.2, run: 0, walk: 0, note: 'วิ่งต่อเนื่องได้แล้ว เหนื่อยเกินเดินพักได้ 1 นาที ไม่ผิด' },
  { easy: 3.5, long: 6, run: 0, walk: 0, note: 'Taper: ลดระยะ ให้ขาสดก่อนวันแข่ง' },
  { easy: 3, long: 10.5, run: 0, walk: 0, note: 'สัปดาห์แข่ง! วางแผนวิ่ง 8 นาที เดิน 1 นาทีตั้งแต่ต้น ดื่มน้ำทุกจุด ออกตัวช้า' },
]

function miniWeek(mode: Venue, week: number): Day[] {
  const n = miniWeeks.length
  const w = miniWeeks[Math.min(Math.max(week, 1), n) - 1]
  const last = week >= n
  const [a, b] = runnerStrength[mode]
  const light = (list: Exercise[]) => list.map(e => ({ ...e, sets: '2' }))
  const longNote = week === 7 || week === 8 ? `${gutNote} · ${rehearsalNote}` : week >= 6 ? gutNote : undefined
  const note = 'มือใหม่: ท่าละ 2 เซ็ต เหลือแรง 3–4 ครั้ง ไม่มีท่ากระโดด'
  const ratio = w.walk ? `วิ่ง ${w.run} นาที / เดิน ${w.walk} นาที` : ''
  const easy = (key: string, day: string, km: number): Day => w.walk
    ? runDay(key, day, `วิ่งสลับเดิน ${km} กม.`, km, 'easy', `${ratio} จนครบระยะ (วิ่งช้าพูดเป็นประโยคได้)`, w.note, guides.runWalk(km, w.run, w.walk))
    : runDay(key, day, 'Easy run', km, 'easy', 'วิ่งเบาระดับพูดคุยได้ (โซน E)', w.note)
  return [
    { key: 'strA', day: 'จันทร์', title: 'เวท A — ทั้งตัว', type: 'strength', duration: '35 นาที', note, exercises: light(arrange([...a, calfHold])) },
    easy('easyA', 'อังคาร', w.easy),
    restDay('rest1', 'พุธ'),
    last ? runDay('easyB', 'พฤหัสบดี', 'Easy run', 2.5, 'easy', 'วิ่งเบาสั้น ๆ ให้ขาตื่นตัว', w.note) : easy('easyB', 'พฤหัสบดี', w.easy),
    last
      ? { key: 'strB', day: 'ศุกร์', title: 'พัก / เดินเบา ๆ', type: 'rest', duration: '-', note: 'สัปดาห์แข่ง งดเวท', exercises: [] }
      : { key: 'strB', day: 'ศุกร์', title: 'เวท B — ทั้งตัว', type: 'strength', duration: '35 นาที', note, exercises: light(arrange(b)) },
    restDay('rest2', 'เสาร์'),
    last
      ? runDay('long', 'อาทิตย์', 'วันแข่ง มินิมาราธอน 10.5 กม.', w.long, 'race', 'วิ่ง 8 นาที เดิน 1 นาทีตั้งแต่ต้น ออกตัวช้ากว่าที่รู้สึกว่าไหว ดื่มน้ำทุกจุด', w.note)
      : w.walk
        ? runDay('long', 'อาทิตย์', `วิ่งยาวสลับเดิน ${w.long} กม.`, w.long, 'long', `${ratio} จนครบระยะ เน้นเวลาบนขา ไม่เน้นความเร็ว`, longNote, guides.runWalk(w.long, w.run, w.walk))
        : runDay('long', 'อาทิตย์', 'วิ่งยาว (Long run)', w.long, 'long', 'ช้าระดับพูดคุยได้ (โซน E) เดินพักได้', longNote),
  ]
}

// ---------- เวทอย่างเดียว ----------
// ใช้วันเวทของโปรแกรมหุ่น 3 วัน (บน/ล่าง/บน) + วันขาที่ 2 = 4 วัน/สัปดาห์ (บน 2 ล่าง 2 แต่ละกล้ามได้ฝึก 2 ครั้ง/สัปดาห์)
// สัปดาห์ที่ 4 ของรอบเป็น Deload ลดเซ็ตครึ่งหนึ่ง น้ำหนักเท่าเดิม
const STRENGTH_DELOAD = 'สัปดาห์ Deload: ทำทุกท่าครึ่งหนึ่งของจำนวนเซ็ต น้ำหนักเท่าเดิม ให้ร่างกายฟื้นก่อนรอบใหม่'

const lowerB: Record<Venue, Exercise[]> = {
  gym: [
    ex('Trap Bar Deadlift', 'เดดลิฟต์บาร์หกเหลี่ยม', '3', '5–8', '2–3 นาที', 'ยืนกลางบาร์ ดันพื้น หลังตรง (ไม่มีบาร์หกเหลี่ยมใช้ Romanian Deadlift)', 'trap bar deadlift form', { easier: 'Romanian Deadlift' }),
    ex('Walking Lunge', 'ลันจ์เดิน', '3', '10–12 / ข้าง', '90 วิ', 'ก้าวยาวพอดี เข่าหลังเกือบแตะพื้น', 'walking lunge proper form'),
    ex('Hip Thrust', 'ฮิปทรัสต์', '3', '8–12', '2 นาที', 'หลังบนพาดม้านั่ง คางชิดอก บีบก้นค้างด้านบน', 'hip thrust proper form'),
    ex('Seated Leg Curl', 'นั่งงอขา', '3', '10–15', '60 วิ', 'ลงช้า คุมตลอดช่วง', 'seated leg curl form'),
    ex('Seated Calf Raise', 'นั่งเขย่งน่อง', '3', '12–15', '60 วิ', 'เข่างอ ~90° ลงสุด ค้างบน', 'seated calf raise form'),
    ex('Hanging Knee Raise', 'ห้อยตัวยกเข่า', '3', '8–12', '60 วิ', 'ไม่แกว่งตัว ม้วนสะโพกขึ้น', 'hanging knee raise form'),
  ],
  park: [
    ex('Reverse Lunge', 'ลันจ์ถอยหลัง', '3', '10–12 / ข้าง', '90 วิ', 'ถอยเท้าไปหลัง ลำตัวตั้ง ดันกลับด้วยส้นเท้าหน้า', 'reverse lunge form'),
    ex('Step-up', 'ก้าวขึ้นม้านั่ง', '3', '8–12 / ข้าง', '90 วิ', 'ดันขึ้นด้วยขาบน ไม่ถีบขาล่าง', 'step up exercise form'),
    ex('Nordic Curl', 'นอร์ดิกเคิร์ล (เกี่ยวเท้าใต้ม้านั่ง)', '3', '3–6', '2 นาที', 'ค่อย ๆ ล้มไปข้างหน้าช้าที่สุด ใช้มือรับ', 'nordic hamstring curl beginner'),
    ex('Single-leg Glute Bridge', 'ยกสะโพกขาเดียว', '3', '12 / ข้าง', '60 วิ', 'บีบก้นค้างด้านบน 1 วิ', 'single leg glute bridge form'),
    ex('Single-leg Calf Raise', 'เขย่งน่องขาเดียว (บนขอบบันได)', '3', '12–15 / ข้าง', '60 วิ', 'ลงช้า 3 วิ', 'single leg calf raise runners'),
    ex('Side Plank', 'แพลงก์ด้านข้าง', '3', '30–45 วิ / ข้าง', '45 วิ', 'สะโพกไม่ตก', 'side plank proper form'),
  ],
}

const restDay = (key: string, day: string): Day => ({ key, day, title: 'พัก / เดินเบา ๆ', type: 'rest', duration: '-', note: 'เดิน 6,000–10,000 ก้าว ยืดเหยียด นอนให้ได้ 7–9 ชั่วโมง', exercises: [] })

function strengthWeek(mode: Venue, week: number): Day[] {
  const [a, legs, b] = (mode === 'gym' ? gymWeek : parkWeek).filter(d => d.type === 'strength')
  const deload = week === 4
  const half = (d: Day): Day => (deload
    ? { ...d, note: STRENGTH_DELOAD, exercises: d.exercises.map(e => ({ ...e, sets: String(Math.max(1, Math.ceil((parseInt(e.sets, 10) || 2) / 2))) })) }
    : d)
  const legsB: Day = { key: 'lowerB', day: 'เสาร์', title: mode === 'gym' ? 'Lower B — สะโพก/ต้นขาหลัง' : 'ขา B — ขาเดียวและต้นขาหลัง (สวน)', type: 'strength', duration: '55 นาที', note: a.note, exercises: lowerB[mode] }
  return [
    half({ ...a, day: 'จันทร์' }), restDay('rest1', 'อังคาร'), half({ ...legs, day: 'พุธ' }), restDay('rest2', 'พฤหัสบดี'),
    half({ ...b, day: 'ศุกร์' }), half(legsB), restDay('rest3', 'อาทิตย์'),
  ]
}

// ทั้งสองเวอร์ชันมี 7 วันเรียง จันทร์→อาทิตย์ ตรงกัน วันวิ่ง/พักเหมือนกัน ต่างกันแค่วันเวท
// ผลเหมือนเดิมเสมอสำหรับ (โปรแกรม, สัปดาห์) จึงเก็บไว้ใช้ซ้ำ: ทุกการ์ดเรียก plan() หลายสัปดาห์ทุกครั้งที่ render
// (โหมดผสมเรียก 7 ครั้งต่อสัปดาห์) เคยเป็นงานหลักตอนสลับแท็บ ห้ามแก้ array/object ที่ได้ไปในที่ (ทุกชั้นของ plan() สร้างของใหม่)
const variantCache = new Map<string, Record<Mode, Day[]>>()
export function variants(program: ProgramId, week: number, tier: Tier = 'finish'): Record<Mode, Day[]> {
  const t: Tier = tier === 'time' && hasTier(program) ? 'time' : 'finish'
  const k = `${program}|${week}|${t}`
  let v = variantCache.get(k)
  if (!v) variantCache.set(k, (v = buildVariants(program, week, t)))
  return v
}

function buildVariants(program: ProgramId, week: number, tier: Tier): Record<Mode, Day[]> {
  const v = program === 'physique' ? { gym: gymWeek, park: parkWeek }
    : program === 'strength' ? { gym: strengthWeek('gym', week), park: strengthWeek('park', week) }
    : program === 'start' ? { gym: startWeek('gym', week), park: startWeek('park', week) }
    : program === 'mini' ? { gym: miniWeek('gym', week), park: miniWeek('park', week) }
    : { gym: raceWeek(program, 'gym', week, tier), park: raceWeek(program, 'park', week, tier) }
  const dh = downhillWeek(program, week)
  const out = dh ? { gym: withDownhill(v.gym), park: withDownhill(v.park) } : v
  return { ...out, home: homeWeek(out.park) }
}

// ซ้อมลงเนินเบา ๆ 3–4 สัปดาห์ก่อนแข่ง: วิ่งลงเนินครั้งเดียวช่วยให้การลงเนินครั้งถัดไปปวด/กล้ามเสียหายน้อยลง
// อยู่ได้ถึง ~6 สัปดาห์ (Byrnes 1985; Tallis 2024 ซ้ำห่าง 3 สัปดาห์) งานวิจัยใช้ลงเนินชัน 10–15% นาน 15–30 นาที
// แอปให้แบบเบากว่ามาก (มือใหม่) และอยู่ก่อน taper เพื่อให้ขาหายปวดก่อนวันแข่ง
export const downhillNote = 'ถ้าเส้นทางแข่งมีช่วงลงเนิน: วิ่งรอบนี้ในเส้นทางที่มีทางลาดลงเล็กน้อย (สะพาน/ถนนลาด) วิ่งลงช้า ๆ 4 × 1 นาที ก้าวสั้นและถี่ ลำตัวตั้ง ไม่เบรกด้วยส้นเท้า เดินขึ้นกลับ ครั้งแรกน่องและต้นขาหน้าอาจปวด 1–2 วัน เป็นเรื่องปกติ ครั้งต่อไป (รวมวันแข่ง) จะปวดน้อยลง'
// ผู้ใช้ตั้ง "เส้นทางแข่งมีเนิน" (synced raceHills — เช่น ขอนแก่นที่เป็นเนินซึมยาว): ซ้อมลงเนินแบบไม่มี "ถ้า",
// วิ่งยาวก่อน taper บนเส้นทางมีเนิน และวันแข่งคุมความเหนื่อยแทนเพซ (Johnson 2022: เร็วสุดเมื่อออกแรงขึ้นเนินเพิ่ม ≤~10%)
export const hillyDownhillNote = 'เส้นทางแข่งมีเนิน: วิ่งรอบนี้ในเส้นทางที่มีทางลาดลงเล็กน้อย (สะพาน/ถนนลาด) วิ่งลงช้า ๆ 4 × 1 นาที ก้าวสั้นและถี่ ลำตัวตั้ง ไม่เบรกด้วยส้นเท้า เดินขึ้นกลับ ครั้งแรกน่องและต้นขาหน้าอาจปวด 1–2 วัน เป็นเรื่องปกติ ครั้งต่อไป (รวมวันแข่ง) จะปวดน้อยลง'
export const hillyLongNote = 'สนามมีเนิน: วิ่งยาวรอบนี้บนเส้นทางที่มีเนินขึ้น–ลงยาว ๆ อย่างน้อยครึ่งทาง ขึ้นเนินคุมความเหนื่อยเท่าทางราบ ปล่อยเพซช้าลงได้ ก้าวสั้นลง ลงเนินไม่เร่งจนต้องเบรก'
export const hillyRaceNote = 'เนินซึม: คุมความเหนื่อย ไม่ใช่เพซ ขึ้นเนินปล่อยให้ช้าลง (ฝืนเพซเดิมขึ้นเนินทำให้ขาหมดก่อนเส้นชัย) ลงเนินก้าวสั้นถี่ ไม่เบรก'

/** ใส่ใน plan() เมื่อผู้ใช้ตั้งว่าเส้นทางแข่งมีเนิน เฉพาะโปรแกรมแข่ง ก่อน taper และวันแข่ง */
export function withHills(days: Day[], program: ProgramId, week: number): Day[] {
  const p = programs[program]
  if (!p.raceKm || p.ongoing) return days
  const add = (d: Day, n: string) => ({ ...d, note: [d.note, n].filter(Boolean).join(' · ') })
  return days.map(d => {
    if (d.note?.includes(downhillNote)) return { ...d, note: d.note.replace(downhillNote, hillyDownhillNote) }
    if (d.runKind === 'race') return add(d, hillyRaceNote)
    if (d.runKind === 'long' && week >= p.weeks - 5 && week <= p.weeks - 2) return add(d, hillyLongNote)
    return d
  })
}

const downhillWeek = (program: ProgramId, week: number) =>
  !!programs[program].raceKm && !programs[program].ongoing && (week === programs[program].weeks - 4 || week === programs[program].weeks - 3)
function withDownhill(days: Day[]): Day[] {
  const i = days.findIndex(d => d.runKind === 'easy' && !/เนิน|Stride/i.test(d.title))
  if (i < 0) return days
  return days.map((d, j) => (j === i ? { ...d, note: [d.note, downhillNote].filter(Boolean).join(' · ') } : d))
}

/**
 * ที่บ้าน/ในห้อง: ใช้แผนวันสวน แต่ท่าที่ต้องมีบาร์ (ดึงข้อ/ดิป/ห้อยตัว) เปลี่ยนเป็นท่าที่ทำในห้องได้
 * เก็บเซ็ต/ครั้ง/พักเดิม (เปลี่ยนหน่วยเฉพาะถ้าท่าใหม่นับเป็นวินาที) ไม่ซ้ำท่าในวันเดียวกัน
 */
function homeWeek(days: Day[]): Day[] {
  return days.map(d => {
    if (d.type !== 'strength') return d
    const used = new Set(d.exercises.map(e => e.name))
    const exercises = d.exercises.map(e => {
      if (e.name === 'Cindy (AMRAP)') return { ...e, th: '5 ดึงเป้ (ข้างละ) + 10 วิดพื้น + 15 สควอท วนให้ได้มากรอบที่สุด', cue: 'ดึงเป้ใส่ขวดน้ำแขนเดียว ไม่มีเป้ใช้ Superman 5 ครั้งแทน' }
      const alts = homeAlt[e.name]
      if (!alts) return e
      const to = alts.find(a => !used.has(a)) ?? alts[alts.length - 1]
      used.add(to)
      const lib = libEx(to)!
      const timed = (r: string) => /วิ/.test(r)
      return { ...e, name: lib.name, th: lib.th, cue: lib.cue, video: lib.video, easier: undefined, harder: undefined, reps: timed(e.reps) !== timed(lib.reps) || (/ข้าง/.test(lib.reps) && !/ข้าง/.test(e.reps)) ? lib.reps : e.reps }
    })
    return { ...d, title: d.title.replace('(สวน)', '(ที่บ้าน)'), exercises }
  })
}

// เลือกยิม/สวนทีละวัน (i = 0 จันทร์ … 6 อาทิตย์)
export function weekPlan(program: ProgramId, week: number, pick: (i: number) => Mode, tier: Tier = 'finish'): Day[] {
  const v = variants(program, week, tier)
  return v.gym.map((g, i) => {
    if (g.type !== 'strength') return g
    // สถานที่ที่แอปไม่รู้จัก (ข้อมูลซิงก์จากเวอร์ชันใหม่กว่า) → ยิม แทนที่จะพังทั้งแอป
    const picked = pick(i)
    const where: Mode = picked in v ? picked : 'gym'
    return { ...v[where][i], location: where }
  })
}

// ระยะวิ่งเป้าหมายของสัปดาห์
export function weekKm(program: ProgramId, week: number, tier: Tier = 'finish') {
  if (program === 'physique') return week <= 4 ? 13 : week === 9 ? 8 : 16
  if (program === 'strength') return 0
  return Math.round(variants(program, week, tier).gym.reduce((s, d) => s + (d.targetKm ?? 0), 0))
}

export const programLength = (id: ProgramId) => (programs[id].ongoing ? `วนรอบ ${programs[id].weeks} สัปดาห์` : `${programs[id].weeks} สัปดาห์`)

export const locationInfo: Record<LocationPref, { label: string; text: string; labelEn: string; textEn: string }> = {
  gym: { label: 'ยิมทุกวัน', text: 'เพิ่มน้ำหนักได้ละเอียด เห็นผลเรื่องกล้ามเร็วที่สุด โดยเฉพาะขา', labelEn: 'Gym every day', textEn: 'Fine-grained loading — fastest muscle gains, especially legs' },
  mix: { label: 'ผสม (แนะนำถ้ามีสมาชิกยิม)', text: 'วันที่มีขา/ท่าหนักไปยิม วันเวทวันสุดท้ายของสัปดาห์ไปสวน (บอดี้เวท)', labelEn: 'Mixed (best with a gym membership)', textEn: 'Leg/heavy days at the gym, the week’s last strength day at the park (bodyweight)' },
  home: { label: 'ที่บ้าน/ในห้อง', text: 'ไม่ต้องมีอุปกรณ์ ท่าที่ต้องใช้บาร์เปลี่ยนเป็น Backpack Row (เป้ใส่ขวดน้ำ), Chair Dips, Lying Leg Raise ขาใช้ท่าขาเดียวและจังหวะลงช้า', labelEn: 'Home / indoors', textEn: 'No equipment — bar moves become Backpack Row (water-bottle backpack), Chair Dips, Lying Leg Raise; legs use single-leg moves and slow lowering' },
  park: { label: 'สวนทุกวัน', text: 'ฟรี ใกล้บ้าน ดีมากสำหรับดึงข้อ/ดิป/วิดพื้น แต่ขาเพิ่มความหนักยาก ใช้ท่าขาเดียวและจังหวะลงช้าแทน', labelEn: 'Park every day', textEn: 'Free and close by — great for pull-ups/dips/push-ups, but legs are hard to load; use single-leg moves and slow lowering' },
}

export const weekNote = (program: ProgramId, week: number, tier: Tier = 'finish') =>
  program === 'strength' ? (week === 4 ? STRENGTH_DELOAD : undefined)
    : program === 'start' ? startWeeks[week - 1]?.note
    : program === 'mini' ? miniWeeks[week - 1]?.note
    : program !== 'physique' ? tableOf(program, tier)[(week - 1) % tableOf(program, tier).length]?.note
      : week === 9 ? 'สัปดาห์ Deload: ทำทุกท่าครึ่งหนึ่งของจำนวนเซ็ต น้ำหนักเท่าเดิม วิ่งเบาอย่างเดียว' : undefined

