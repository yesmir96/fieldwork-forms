import { Check, ChevronDown } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import type { KeyboardEvent, RefObject } from 'react'

type Choice<Value> = { value: Value; label: string }

export function FormsMenu<Value extends string>({ label, caption, icon: Icon, options, value, onSelect, triggerRef }: {
  label: string
  caption: string
  icon: LucideIcon
  options: readonly Choice<Value>[]
  value: Value
  onSelect: (value: Value) => void
  triggerRef?: RefObject<HTMLButtonElement | null>
}) {
  const id = useId()
  const [open, setOpen] = useState(false)
  const wrapper = useRef<HTMLDivElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const localTrigger = useRef<HTMLButtonElement>(null)
  const trigger = triggerRef ?? localTrigger
  const initialFocus = useRef<'selected' | 'first' | 'last'>('selected')

  useLayoutEffect(() => {
    if (!open) return
    const items = Array.from(menu.current?.querySelectorAll('button') ?? [])
    const selected = items.find(item => item.getAttribute('aria-checked') === 'true')
    const target = initialFocus.current === 'last' ? items.at(-1) : items[0]
    const focusTarget = initialFocus.current === 'selected' ? selected ?? target : target
    focusTarget?.focus()
  }, [open])

  useEffect(() => {
    if (!open) return
    function dismiss(event: PointerEvent) {
      if (event.target instanceof Node && !wrapper.current?.contains(event.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
  }, [open])

  function openMenu(focus: typeof initialFocus.current) {
    initialFocus.current = focus
    setOpen(true)
  }

  function closeMenu() {
    trigger.current?.focus()
    setOpen(false)
  }

  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    const items = Array.from(event.currentTarget.querySelectorAll('button'))
    const index = items.findIndex(item => item === document.activeElement)
    switch (event.key) {
      case 'ArrowDown':
        items[(index + 1) % items.length]?.focus()
        break
      case 'ArrowUp':
        items[(index - 1 + items.length) % items.length]?.focus()
        break
      case 'Home':
        items[0]?.focus()
        break
      case 'End':
        items.at(-1)?.focus()
        break
      case 'Escape':
        closeMenu()
        break
      case 'Tab':
        if (!event.shiftKey) return
        closeMenu()
        break
      default:
        return
    }
    event.preventDefault()
  }

  return (
    <div className="forms-menu" ref={wrapper} onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false)
    }}>
      <button ref={trigger} type="button" className="secondary forms-menu-trigger" aria-label={`${label}, ${caption}`}
        aria-haspopup="menu" aria-expanded={open} aria-controls={open ? id : undefined}
        onClick={() => open ? setOpen(false) : openMenu('selected')}
        onKeyDown={event => {
          if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
          event.preventDefault()
          openMenu(event.key === 'ArrowDown' ? 'first' : 'last')
        }}>
        <Icon size={16} strokeWidth={1.7} aria-hidden="true" />
        {caption}
        <ChevronDown size={14} strokeWidth={1.7} aria-hidden="true" />
      </button>
      {open && <div id={id} ref={menu} className="forms-menu-options" role="menu" aria-label={label} onKeyDown={navigate}>
        {options.map(option => <button key={option.value} type="button" role="menuitemradio" tabIndex={-1}
          aria-checked={option.value === value} onClick={() => { onSelect(option.value); closeMenu() }}>
          <Check size={15} aria-hidden="true" />{option.label}
        </button>)}
      </div>}
    </div>
  )
}
