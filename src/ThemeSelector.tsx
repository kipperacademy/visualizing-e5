import { Monitor, Moon, Sun } from 'lucide-react'

const themes = [
  { mode: 'light', label: 'Light', Icon: Sun },
  { mode: 'dark', label: 'Dark', Icon: Moon },
  { mode: 'system', label: 'System', Icon: Monitor },
]

export function ThemeSelector() {
  return (
    <div className="theme-choice" role="radiogroup" aria-label="Interface theme">
      {themes.map(({ mode, label, Icon }) => (
        <label key={mode} title={label}>
          <input
            type="radio"
            name="theme"
            aria-label={label}
            value={mode}
            defaultChecked={mode === document.documentElement.dataset.themeMode}
            onChange={() => {
              document.documentElement.dataset.themeMode = mode
              try {
                localStorage.setItem('ka-theme', mode)
              } catch {
                // Keep the current tab usable without persistent storage.
              }
            }}
          />
          <Icon />
        </label>
      ))}
    </div>
  )
}
