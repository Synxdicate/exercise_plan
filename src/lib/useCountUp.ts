import { useEffect, useRef, useState } from 'react'

const reduced = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/**
 * ตัวเลขนับขึ้นถึง target (ease-out) ครั้งแรกนับจาก 0 ครั้งต่อไปนับต่อจากค่าที่แสดงอยู่
 * (ตัวเลขที่เปลี่ยนบ่อยจะไม่เด้งกลับไป 0) ปิดเองเมื่อผู้ใช้ตั้งลดการเคลื่อนไหว
 */
export function useCountUp(target: number, ms = 700) {
  const [v, setV] = useState(() => (reduced() ? target : 0))
  const shown = useRef(0)
  useEffect(() => {
    if (reduced()) return
    let raf = 0
    const from = shown.current
    const start = performance.now()
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / ms)
      shown.current = from + (target - from) * (1 - (1 - p) ** 3)
      setV(shown.current)
      if (p < 1) raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [target, ms])
  return reduced() ? target : v
}
