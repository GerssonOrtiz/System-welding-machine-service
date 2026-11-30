'use client'

import React from 'react'

interface ResetPasswordModalProps {
  target: { id: string; username: string } | null
  resettingPassword: boolean
  newPasswordValue: string
  onClose: () => void
  onChangePassword: (value: string) => void
  onSubmit: (e: React.FormEvent) => void
}

export default function ResetPasswordModal({
  target,
  resettingPassword,
  newPasswordValue,
  onClose,
  onChangePassword,
  onSubmit,
}: ResetPasswordModalProps) {
  if (!target) return null

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-bg-surface border border-neon-blue/40 rounded-xl p-6 max-w-md w-full shadow-2xl space-y-4 relative">
        <div className="flex items-center justify-between border-b border-border-subtle pb-3">
          <h3 className="text-base font-extrabold uppercase text-neon-blue tracking-wider">
            Cambiar Contraseña de Usuario
          </h3>
          <button
            onClick={onClose}
            className="text-text-muted hover:text-white text-sm font-bold"
          >
            ✕
          </button>
        </div>

        <p className="text-xs text-text-secondary">
          Establecer una nueva contraseña para el usuario{' '}
          <strong className="text-neon-blue font-mono">{target.username}</strong>.
        </p>

        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-text-secondary uppercase tracking-wider">
              Nueva Contraseña
            </label>
            <input
              type="password"
              required
              minLength={6}
              disabled={resettingPassword}
              placeholder="Mínimo 6 caracteres"
              value={newPasswordValue}
              onChange={(e) => onChangePassword(e.target.value)}
              className="w-full bg-bg-base border border-border-subtle rounded px-3 py-2 text-xs text-text-primary focus:outline-none focus:border-neon-blue font-mono"
            />
          </div>

          <div className="flex gap-3 justify-end pt-3 border-t border-border-subtle/50">
            <button
              type="button"
              onClick={onClose}
              className="bg-bg-base border border-border-subtle hover:border-text-secondary text-[11px] font-extrabold uppercase tracking-wider px-4 py-2 rounded transition-all"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={resettingPassword}
              className="bg-electric hover:brightness-110 disabled:opacity-50 text-white text-[11px] font-extrabold uppercase tracking-wider px-4 py-2 rounded transition-all shadow-[0_0_12px_rgba(0,82,255,0.4)]"
            >
              {resettingPassword ? 'Guardando...' : 'Actualizar Contraseña'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
