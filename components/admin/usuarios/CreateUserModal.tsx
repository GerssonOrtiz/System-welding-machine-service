'use client'

import React from 'react'

export interface NewUserFormData {
  username: string
  fullName: string
  password: string
  role: string
}

interface CreateUserModalProps {
  isOpen: boolean
  creatingUser: boolean
  newUserData: NewUserFormData
  validRoles: string[]
  onClose: () => void
  onChange: (data: NewUserFormData) => void
  onSubmit: (e: React.FormEvent) => void
}

export default function CreateUserModal({
  isOpen,
  creatingUser,
  newUserData,
  validRoles,
  onClose,
  onChange,
  onSubmit,
}: CreateUserModalProps) {
  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-bg-surface border border-neon-blue/40 rounded-xl p-6 max-w-md w-full shadow-2xl space-y-4 relative">
        <div className="flex items-center justify-between border-b border-border-subtle pb-3">
          <h3 className="text-base font-extrabold uppercase text-neon-blue tracking-wider">
            + Registrar Nuevo Usuario
          </h3>
          <button
            onClick={onClose}
            className="text-text-muted hover:text-white text-sm font-bold"
          >
            ✕
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-text-secondary uppercase tracking-wider">
              Nombre Completo
            </label>
            <input
              type="text"
              required
              disabled={creatingUser}
              placeholder="ej. Mauricio Beltrán"
              value={newUserData.fullName}
              onChange={(e) => onChange({ ...newUserData, fullName: e.target.value })}
              className="w-full bg-bg-base border border-border-subtle rounded px-3 py-2 text-xs text-text-primary focus:outline-none focus:border-neon-blue font-sans"
            />
            <p className="text-[10px] text-text-muted">
              Este es el nombre visible asignado a este inicio de sesión.
            </p>
          </div>

          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-text-secondary uppercase tracking-wider">
              Nombre de Usuario (Login)
            </label>
            <input
              type="text"
              required
              disabled={creatingUser}
              placeholder="ej. mbeltran"
              value={newUserData.username}
              onChange={(e) => onChange({ ...newUserData, username: e.target.value })}
              className="w-full bg-bg-base border border-border-subtle rounded px-3 py-2 text-xs text-text-primary focus:outline-none focus:border-neon-blue font-mono"
            />
            <p className="text-[10px] text-text-muted">
              Se le asignará automáticamente el correo{' '}
              <span className="font-mono text-neon-blue">
                {newUserData.username.toLowerCase() || 'usuario'}@cabelab.local
              </span>
            </p>
          </div>

          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-text-secondary uppercase tracking-wider">
              Contraseña Inicial
            </label>
            <input
              type="password"
              required
              minLength={6}
              disabled={creatingUser}
              placeholder="Mínimo 6 caracteres"
              value={newUserData.password}
              onChange={(e) => onChange({ ...newUserData, password: e.target.value })}
              className="w-full bg-bg-base border border-border-subtle rounded px-3 py-2 text-xs text-text-primary focus:outline-none focus:border-neon-blue font-mono"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-text-secondary uppercase tracking-wider">
              Rol Asignado
            </label>
            <select
              value={newUserData.role}
              disabled={creatingUser}
              onChange={(e) => onChange({ ...newUserData, role: e.target.value })}
              className="w-full bg-bg-elevated border border-border-subtle rounded px-3 py-2 text-xs uppercase tracking-wider text-text-primary focus:outline-none focus:border-neon-blue"
            >
              {validRoles.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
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
              disabled={creatingUser}
              className="bg-electric hover:brightness-110 disabled:opacity-50 text-white text-[11px] font-extrabold uppercase tracking-wider px-4 py-2 rounded transition-all shadow-[0_0_12px_rgba(0,82,255,0.4)]"
            >
              {creatingUser ? 'Creando...' : 'Crear Usuario'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
