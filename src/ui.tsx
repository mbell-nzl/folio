import type { ComponentChildren, JSX } from 'preact'
import { useLayoutEffect, useRef } from 'preact/hooks'
import { X } from 'lucide-preact'
import type { Area, Slot } from './model'

type IconProps = JSX.ButtonHTMLAttributes<HTMLButtonElement> & { label: string }
export function IconButton({ label, ...props }: IconProps) {
  return <button type="button" class="icon" title={label} aria-label={label} {...props} />
}

export function Modal({
  title,
  close,
  children,
  onKeyDown,
  wide = false,
}: {
  title: string
  close?: () => void
  children: ComponentChildren
  onKeyDown?: (e: KeyboardEvent) => void
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      class={wide ? 'wide' : ''}
      onKeyDown={(e) => {
        e.stopPropagation()
        onKeyDown?.(e)
      }}
      onCancel={(e) => {
        e.preventDefault()
        close?.()
      }}
      onClick={(e) => {
        if (e.target === ref.current) {
          const r = ref.current!.getBoundingClientRect()
          if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
            close?.()
        }
      }}
    >
      <header>
        <h2>{title}</h2>
        {close && (
          <IconButton label="Close" onClick={close}>
            <X />
          </IconButton>
        )}
      </header>
      {children}
    </dialog>
  )
}

export function bounds(area: Area, s: Slot) {
  return {
    left: (s.x / area.width) * 100 + '%',
    top: (s.y / area.height) * 100 + '%',
    width: (s.w / area.width) * 100 + '%',
    height: (s.h / area.height) * 100 + '%',
  }
}
export function Diagram({ area, slots }: { area: Area; slots: Slot[] }) {
  return (
    <svg class="diagram" viewBox={'0 0 ' + area.width + ' ' + area.height} aria-hidden="true">
      {slots.map(({ x, y, w, h }) => (
        <rect
          x={x + 0.07}
          y={y + 0.07}
          width={Math.max(0, w - 0.14)}
          height={Math.max(0, h - 0.14)}
          rx=".23"
        />
      ))}
    </svg>
  )
}
export function NumberField({
  label,
  value,
  set,
  integer,
  min = 0.01,
  max = 120,
}: {
  label: string
  value: number
  set: (n: number) => void
  integer?: boolean
  min?: number
  max?: number
}) {
  return (
    <label>
      {label}
      <input
        type="number"
        min={min}
        max={max}
        step={integer ? 1 : 'any'}
        required
        value={Number.isFinite(value) ? value : ''}
        onInput={(e) => set(e.currentTarget.valueAsNumber)}
      />
    </label>
  )
}
