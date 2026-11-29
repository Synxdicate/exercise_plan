import { useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { ChevronDown, X } from 'lucide-react'
import { createPortal } from 'react-dom'

import { cx } from '../lib/cx'
import { CARD, GroupCtx, useInGroup } from '../lib/cardGroup'
import { trNow } from '../lib/i18n'
import { useBackClose } from '../lib/back'
import { useCountUp } from '../lib/useCountUp'

/** รวมการ์ดรองหลายใบเป็นการ์ดเดียวคั่นด้วยเส้น (ลดจำนวนก้อนบนจอ) การ์ดลูกที่ไม่แสดงอะไร (null) หายไปเอง ไม่มีลูกเลยก็ซ่อนทั้งกลุ่ม */
export function CardGroup({ children }: { children: ReactNode }) {
  return (
    <GroupCtx.Provider value={true}>
      <div className={cx(CARD, 'divide-y divide-line overflow-hidden empty:hidden')}>{children}</div>
    </GroupCtx.Provider>
  )
}

export function Card({ children, className, title, action }: { children: ReactNode; className?: string; title?: ReactNode; action?: ReactNode }) {
  const inGroup = useInGroup()
  return (
    <section className={cx(!inGroup && CARD, 'p-3.5', className)}>
      {(title || action) && (
        <div className="mb-2.5 flex items-center justify-between gap-2">
          {title && <h2 className="card-title text-[15px] font-bold">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

const variants = {
  primary: 'bg-accent-fill text-white shadow-sm active:scale-[.98]',
  success: 'bg-good-fill text-white active:scale-[.98]',
  run: 'bg-run-fill text-white active:scale-[.98]',
  soft: 'bg-raised text-ink ring-1 ring-line',
  ghost: 'text-run',
  danger: 'text-bad',
}

export function Button({ variant = 'primary', size = 'md', className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof variants; size?: 'sm' | 'md' | 'lg' }) {
  return (
    <button
      {...rest}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-full font-semibold transition disabled:opacity-50',
        size === 'sm' && 'px-3 py-1.5 text-sm',
        size === 'md' && 'px-4 py-2.5',
        size === 'lg' && 'px-6 py-4 text-lg',
        variants[variant],
        className,
      )}
    />
  )
}

/** ตัวเลขนับขึ้นตอนแสดงครั้งแรก ทศนิยมเท่าค่าจริง */
function CountUp({ value }: { value: number }) {
  const v = useCountUp(value)
  const dp = String(value).split('.')[1]?.length ?? 0
  return <>{v.toFixed(Math.min(dp, 2))}</>
}

export function Stat({ label, value, sub, accent }: { label: string; value: ReactNode; sub?: ReactNode; accent?: boolean }) {
  return (
    <div className="rounded-xl bg-raised px-3 py-2">
      <div className="text-xs text-muted">{label}</div>
      <div className={cx('text-lg font-bold leading-tight tabular-nums', accent && 'text-accent')}>{typeof value === 'number' ? <CountUp value={value} /> : value}</div>
      {sub && <div className="text-xs leading-tight text-muted">{sub}</div>}
    </div>
  )
}

export function Badge({ children, tone = 'accent' }: { children: ReactNode; tone?: 'accent' | 'run' | 'good' | 'muted' }) {
  const tones = {
    accent: 'bg-accent-soft text-accent',
    run: 'bg-run/15 text-run',
    good: 'bg-good/15 text-good',
    muted: 'bg-raised text-muted ring-1 ring-line',
  }
  return <span className={cx('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold', tones[tone])}>{children}</span>
}

/** busy = เนื้อหาของตัวเลือกที่เพิ่งแตะยัง render ตามมาอยู่ (useDeferredValue) */
export function Segmented<T extends string>({ value, options, onChange, busy }: { value: T; options: { value: T; label: ReactNode }[]; onChange: (v: T) => void; busy?: boolean }) {
  const idx = options.findIndex(o => o.value === value)
  return (
    <div data-segmented aria-busy={busy || undefined} className="relative flex rounded-full bg-raised p-1 ring-1 ring-line">
      {/* แผ่นที่เลือกเลื่อนไปหาตัวเลือกใหม่ (ปุ่มกว้างเท่ากันทุกปุ่ม) */}
      {idx >= 0 && <span aria-hidden className="absolute inset-y-1 rounded-full bg-card shadow-sm transition-[left] duration-300 ease-[cubic-bezier(.2,.8,.2,1)]"
        style={{ width: `calc((100% - 8px) / ${options.length})`, left: `calc(4px + (100% - 8px) * ${idx} / ${options.length})` }} />}
      {options.map(o => (
        <button key={o.value} onClick={() => onChange(o.value)} aria-pressed={value === o.value}
          className={cx('relative flex min-w-0 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full py-2 text-sm font-semibold transition',
            // 4 ตัวเลือกขึ้นไปบนจอแคบ: ลดขอบและซ่อนไอคอน ไม่ให้ข้อความตัดบรรทัดจนเมนูสูงไม่เท่ากัน
            options.length >= 4 ? 'px-1.5 max-[399px]:[&>svg]:hidden' : 'px-3',
            value === o.value ? 'text-accent' : 'text-muted')}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Meter({ value, max, tone = 'accent' }: { value: number; max: number; tone?: 'accent' | 'good' | 'run' }) {
  const bg = { accent: 'bg-accent-fill', good: 'bg-good-fill', run: 'bg-run-fill' }[tone]
  return (
    <div className="h-2 overflow-hidden rounded-full bg-body">
      <div className={cx('bar-grow h-full rounded-full transition-all', bg)} style={{ width: `${Math.min(100, (value / max) * 100)}%` }} />
    </div>
  )
}

// พับ/กางแบบนุ่ม ๆ ด้วย grid-rows (ไม่ต้องรู้ความสูงล่วงหน้า)
export function Collapse({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <div className={cx('grid transition-[grid-template-rows,opacity] duration-300 ease-out', open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0')} aria-hidden={!open} inert={!open}>
      <div className="min-h-0 overflow-hidden">{children}</div>
    </div>
  )
}

// แผ่นเลื่อนขึ้นจากด้านล่าง (มือถือ) / กล่องกลางจอ (จอใหญ่)
// หน้าเต็มจอ/ป๊อปอัปต้องอยู่นอก <main> ที่มีแอนิเมชัน ไม่อย่างนั้นจะถูกหัวแอปกับเมนูล่างทับ
export const Portal = ({ children }: { children: ReactNode }) => createPortal(children, document.body)

export function Sheet({ onClose, children, title }: { onClose: () => void; children: ReactNode; title?: ReactNode }) {
  useBackClose(onClose)
  // ลากแถบด้านบนลงเพื่อปิด (เกิน 90 px หรือปัดเร็ว)
  const [drag, setDrag] = useState(0)
  const start = useRef<{ y: number; t: number } | null>(null)
  const onDown = (e: React.PointerEvent) => { start.current = { y: e.clientY, t: Date.now() }; e.currentTarget.setPointerCapture(e.pointerId) }
  const onMove = (e: React.PointerEvent) => { if (start.current) setDrag(Math.max(0, e.clientY - start.current.y)) }
  const onUp = (e: React.PointerEvent) => {
    if (!start.current) return
    const dy = e.clientY - start.current.y
    const fast = dy > 40 && dy / Math.max(1, Date.now() - start.current.t) > 0.6
    start.current = null
    if (dy > 90 || fast) onClose()
    else setDrag(0)
  }
  return (
    <Portal>
    <div className="fixed inset-0 z-50 flex animate-fade-in items-end justify-center bg-black/50 sm:items-center" onClick={onClose}>
      {/* ชั้นนอกเล่นแอนิเมชันตอนเปิด ชั้นในขยับตามนิ้ว (animation fill-mode จะทับ transform ถ้าอยู่ชั้นเดียวกัน) */}
      <div className="w-full max-w-lg animate-sheet-up sm:animate-fade-up" onClick={e => e.stopPropagation()}>
      <div className={cx('flex max-h-[92dvh] flex-col rounded-t-3xl bg-card sm:rounded-3xl', !drag && 'transition-transform duration-200')}
        style={drag ? { transform: `translateY(${drag}px)` } : undefined}>
        <div className="shrink-0 touch-none px-4 pt-2" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
          <div className="mx-auto mb-1 h-1.5 w-10 rounded-full bg-line sm:hidden" />
          <div className="flex min-h-10 items-center gap-2 pb-2">
            <div className="min-w-0 flex-1 text-lg font-bold">{title}</div>
            <button onClick={onClose} onPointerDown={e => e.stopPropagation()} aria-label={trNow('ปิด', 'Close')} className="grid size-9 shrink-0 place-items-center rounded-full bg-raised text-muted"><X size={18} /></button>
          </div>
        </div>
        <div className="min-h-0 overflow-y-auto overscroll-contain px-4 pb-[calc(var(--sab)+1rem)]">{children}</div>
      </div>
      </div>
    </div>
    </Portal>
  )
}

// การ์ดที่พับเก็บได้ ใช้กับเนื้อหาอ่านประกอบ ให้หน้าไม่ยาวเกินไป
export function Disclosure({ title, summary, children, defaultOpen = false }: { title: ReactNode; summary?: ReactNode; children: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen)
  // เนื้อหาที่พับอยู่ยังไม่ render จนกว่าจะเปิดครั้งแรก (บางอันคิดหนัก เช่น สรุปโปรแกรม) เปิดแล้วเก็บไว้ให้แอนิเมชันตอนพับ
  const [mounted, setMounted] = useState(defaultOpen)
  const inGroup = useInGroup()
  return (
    <section className={cx(!inGroup && CARD)}>
      <button onClick={() => { setOpen(!open); setMounted(true) }} aria-expanded={open} className="flex w-full items-center gap-2 p-3.5 text-left active:scale-100">
        <span className="min-w-0 flex-1">
          <span className="card-title block text-[15px] font-bold">{title}</span>
          {summary && !open && <span className="block truncate text-xs text-muted">{summary}</span>}
        </span>
        <ChevronDown size={18} className={cx('shrink-0 text-muted transition-transform duration-300', open && 'rotate-180')} />
      </button>
      <Collapse open={open}><div className="px-3.5 pb-3.5">{mounted && children}</div></Collapse>
    </section>
  )
}

/** หัวข้อกลุ่มการ์ด: แบ่งหน้าเป็นช่วง ๆ (สิ่งที่ต้องทำ → เครื่องมือ → สรุป) ให้กวาดตาหาของได้เร็ว */
export function SectionLabel({ children }: { children: ReactNode }) {
  return <h2 className="px-1 pt-3 text-xs font-bold uppercase tracking-wide text-muted">{children}</h2>
}

