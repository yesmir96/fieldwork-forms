import { SunMoon } from 'lucide-react'
import { useLayoutEffect, useState } from 'react'

const storageKey = 'shorty-appearance'

function parseAppearance(value: string | null | undefined) {
  return value === 'light' || value === 'dark' ? value : 'system'
}

export function Appearance() {
  const root = document.documentElement
  const [appearance, setAppearance] = useState(() => parseAppearance(root.dataset.appearance))

  useLayoutEffect(() => {
    const system = matchMedia('(prefers-color-scheme: dark)')

    function applyAppearance() {
      const dark = appearance === 'dark' || (appearance === 'system' && system.matches)
      root.dataset.appearance = appearance
      root.dataset.theme = dark ? 'dark' : 'light'
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', getComputedStyle(root).backgroundColor)
    }

    function syncAppearance(event: StorageEvent) {
      if (event.key === storageKey || event.key === null) setAppearance(parseAppearance(event.newValue))
    }

    applyAppearance()
    system.addEventListener('change', applyAppearance)
    window.addEventListener('storage', syncAppearance)
    return () => {
      system.removeEventListener('change', applyAppearance)
      window.removeEventListener('storage', syncAppearance)
    }
  }, [appearance, root])

  return (
    <label className="appearance">
      <SunMoon size={16} aria-hidden="true" />
      <span className="sr-only">Appearance</span>
      <select value={appearance} onChange={event => {
        const next = parseAppearance(event.target.value)
        setAppearance(next)
        try {
          if (next === 'system') localStorage.removeItem(storageKey)
          else localStorage.setItem(storageKey, next)
        } catch {}
      }}>
        <option value="system">System</option>
        <option value="light">Light</option>
        <option value="dark">Dark</option>
      </select>
    </label>
  )
}
