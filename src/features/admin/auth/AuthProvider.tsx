import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { getSupabase } from '@/services/supabase'
import { canUse, type RoleCode } from './roles'

export interface Profile { id: string; full_name: string | null; role: RoleCode }

type AuthState =
  | { status: 'loading' }
  | { status: 'signed-out'; notice?: string }
  | { status: 'error'; message: string }
  /** Llegó desde el enlace de recuperación: debe fijar una contraseña nueva */
  | { status: 'recovery'; session: Session }
  | { status: 'signed-in'; session: Session; profile: Profile | null; permissions: ReadonlySet<string> }

interface AuthApi {
  state: AuthState
  /** ¿Puede usar esa función? Permiso + módulo abierto a su rol (solo interfaz; la base decide) */
  can: (code: string) => boolean
  signIn: (email: string, password: string) => Promise<string | null>
  signOut: () => Promise<void>
  requestPasswordReset: (email: string) => Promise<string | null>
  /** Crea una cuenta sin acceso (rol «Sin acceso»); un administrador debe asignarle un rol */
  signUp: (fullName: string, email: string, password: string, redirectPath?: string) => Promise<{ error: string | null; needsConfirmation: boolean }>
  /** Vuelve a leer rol y permisos (p. ej. tras ser aprobado) */
  refresh: () => Promise<void>
  updatePassword: (password: string) => Promise<string | null>
}

const AuthContext = createContext<AuthApi | null>(null)

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth fuera de AuthProvider')
  return ctx
}

/** Ruta a la que vuelve el enlace del correo de recuperación */
export const RESET_PATH = '/admin/restablecer'

/**
 * El enlace de recuperación trae `type=recovery` (o un error) en el hash de la URL.
 * Se lee al cargar el módulo, antes de que supabase-js lo procese y lo borre.
 */
const initialHash = typeof window !== 'undefined' ? window.location.hash : ''
const arrivedFromRecoveryLink = /(^|[#&])type=recovery(&|$)/.test(initialHash)
const linkError = (() => {
  const m = /(^|[#&])error_description=([^&]*)/.exec(initialHash)
  if (!m) return undefined
  const raw = decodeURIComponent((m[2] ?? '').replace(/\+/g, ' '))
  return /expired|invalid/i.test(raw) ? 'El enlace de recuperación caducó o ya se usó. Pide uno nuevo.' : raw
})()

async function loadAccess(userId: string): Promise<{ profile: Profile | null; permissions: Set<string> }> {
  const sb = await getSupabase()
  const [{ data: profile }, { data: perms }] = await Promise.all([
    sb.from('profiles').select('id, full_name, role').eq('id', userId).maybeSingle(),
    sb.rpc('my_permissions'),
  ])
  return { profile: (profile as Profile | null) ?? null, permissions: new Set((perms as string[] | null) ?? []) }
}

const authMessage = (message: string, status?: number) => {
  if (/invalid login/i.test(message)) return 'Correo o contraseña incorrectos.'
  if (/email not confirmed/i.test(message)) return 'Confirma tu correo antes de entrar.'
  if (/already registered|already been registered|user already exists/i.test(message)) return 'Ya existe una cuenta con ese correo. Inicia sesión o recupera tu contraseña.'
  if (/signups? not allowed|signup.*disabled/i.test(message)) return 'El registro de cuentas está desactivado. Pide acceso al administrador.'
  if (/same.*password|different from the old/i.test(message)) return 'La contraseña nueva debe ser distinta de la anterior.'
  if (/weak|pwned|leaked|compromised/i.test(message)) return 'Esa contraseña es débil o aparece en filtraciones conocidas. Elige otra.'
  if (status === 429 || /rate limit/i.test(message)) return 'Demasiados intentos. Espera unos minutos.'
  return message
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'loading' })
  const recovery = useRef(arrivedFromRecoveryLink)

  useEffect(() => {
    let alive = true
    let unsubscribe = () => {}

    const apply = async (session: Session | null) => {
      if (!session) { if (alive) setState({ status: 'signed-out', notice: linkError }); return }
      if (recovery.current) { if (alive) setState({ status: 'recovery', session }); return }
      const access = await loadAccess(session.user.id).catch(() => ({ profile: null, permissions: new Set<string>() }))
      if (alive) setState({ status: 'signed-in', session, ...access })
    }

    getSupabase().then((sb) => {
      const sub = sb.auth.onAuthStateChange((event, session) => {
        if (event === 'PASSWORD_RECOVERY') recovery.current = true
        // INITIAL_SESSION da el estado inicial; TOKEN_REFRESHED no cambia permisos
        if (['INITIAL_SESSION', 'SIGNED_IN', 'SIGNED_OUT', 'USER_UPDATED', 'PASSWORD_RECOVERY'].includes(event)) {
          if (event === 'SIGNED_OUT') recovery.current = false
          // Fuera del callback: supabase-js no admite llamadas que esperen dentro de él
          setTimeout(() => void apply(session), 0)
        }
      })
      unsubscribe = () => sub.data.subscription.unsubscribe()
    }).catch((e: unknown) => alive && setState({ status: 'error', message: e instanceof Error ? e.message : 'No se pudo conectar' }))
    return () => { alive = false; unsubscribe() }
  }, [])

  const api = useMemo<AuthApi>(() => ({
    state,
    can: (code) => state.status === 'signed-in' && canUse(state.profile?.role, state.permissions, code),
    async signIn(email, password) {
      const sb = await getSupabase()
      const { error } = await sb.auth.signInWithPassword({ email, password })
      return error ? authMessage(error.message, error.status) : null
    },
    async signOut() {
      const sb = await getSupabase()
      await sb.auth.signOut()
    },
    async requestPasswordReset(email) {
      const sb = await getSupabase()
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}${RESET_PATH}` })
      // No se revela si el correo existe: solo se informan errores de límite o de red
      if (error && (error.status === 429 || /rate limit/i.test(error.message))) return authMessage(error.message, 429)
      if (error && !error.status) return 'No se pudo enviar el correo. Revisa tu conexión.'
      return null
    },
    async signUp(fullName, email, password, redirectPath = '/admin') {
      const sb = await getSupabase()
      const { data, error } = await sb.auth.signUp({
        email,
        password,
        options: { data: { full_name: fullName }, emailRedirectTo: `${window.location.origin}${redirectPath}` },
      })
      if (error) return { error: authMessage(error.message, error.status), needsConfirmation: false }
      // Sin sesión = Supabase pide confirmar el correo (o el correo ya existía: no se revela)
      return { error: null, needsConfirmation: !data.session }
    },
    async refresh() {
      if (state.status !== 'signed-in') return
      const access = await loadAccess(state.session.user.id).catch(() => null)
      if (access) setState({ status: 'signed-in', session: state.session, ...access })
    },
    async updatePassword(password) {
      const sb = await getSupabase()
      const { error } = await sb.auth.updateUser({ password })
      if (error) return authMessage(error.message, error.status)
      // Contraseña fijada: vuelve al flujo normal
      recovery.current = false
      window.history.replaceState(null, '', '/admin')
      const { data } = await sb.auth.getSession()
      if (data.session) {
        const access = await loadAccess(data.session.user.id).catch(() => ({ profile: null, permissions: new Set<string>() }))
        setState({ status: 'signed-in', session: data.session, ...access })
      }
      return null
    },
  }), [state])

  return <AuthContext.Provider value={api}>{children}</AuthContext.Provider>
}
