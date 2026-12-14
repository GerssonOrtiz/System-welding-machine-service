'use client'

import { useEffect, useState } from 'react'
import { Moon, Sun } from 'lucide-react'

const THEME_STORAGE_KEY = 'synapse-theme'

export function ThemeToggle() {
  const [isLight, setIsLight] = useState(false)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
    const saved = localStorage.getItem(THEME_STORAGE_KEY)
    const lightActive = saved === 'light' || document.documentElement.classList.contains('light')
    setIsLight(lightActive)
    if (lightActive) {
      document.documentElement.classList.add('light')
    }
  }, [])

  const toggleTheme = () => {
    const nextLight = !isLight
    setIsLight(nextLight)
    if (nextLight) {
      document.documentElement.classList.add('light')
      localStorage.setItem(THEME_STORAGE_KEY, 'light')
    } else {
      document.documentElement.classList.remove('light')
      localStorage.setItem(THEME_STORAGE_KEY, 'dark')
    }
  }

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isLight ? 'Cambiar a tema oscuro' : 'Cambiar a tema claro'}
      title={isLight ? 'Cambiar a tema oscuro' : 'Cambiar a tema claro'}
      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.1] border border-white/10 hover:border-cyan-400/40 text-slate-300 hover:text-cyan-300 text-xs font-medium transition-all"
    >
      {mounted && isLight ? (
        <>
          <Moon size={14} className="text-indigo-500" />
          <span className="hidden md:inline">Oscuro</span>
        </>
      ) : (
        <>
          <Sun size={14} className="text-amber-400" />
          <span className="hidden md:inline">Claro</span>
        </>
      )}
    </button>
  )
}
