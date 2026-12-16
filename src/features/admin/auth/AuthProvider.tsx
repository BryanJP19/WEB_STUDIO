import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { getSupabase } from '@/services/supabase'
import type { RoleCode } from './roles'

export interface Profile { id: string; full_name: string | null; role: RoleCode }

type AuthState =
  | { status: 'loading' }
  | { status: 'signed-out' }
  | { status: 'error'; message: string }
  | { status: 'signed-in'; session: Session; profile: Profile | null }

interface AuthApi { state: AuthState; signIn: (email: string, password: string) => Promise<string | null>; signOut: () => Promise<void> }

const AuthContext = createContext<AuthApi | null>(null)

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth fuera de AuthProvider')
  return ctx
}

async function loadProfile(userId: string): Promise<Profile | null> {
  const sb = await getSupabase()
  const { data } = await sb.from('profiles').select('id, full_name, role').eq('id', userId).maybeSingle()
  return (data as Profile | null) ?? null
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'loading' })

  useEffect(() => {
    let alive = true
    let unsubscribe = () => {}
    const apply = async (session: Session | null) => {
      if (!session) { if (alive) setState({ status: 'signed-out' }); return }
      const profile = await loadProfile(session.user.id).catch(() => null)
      if (alive) setState({ status: 'signed-in', session, profile })
    }
    getSupabase().then(async (sb) => {
      const { data } = await sb.auth.getSession()
      await apply(data.session)
      const sub = sb.auth.onAuthStateChange((event, session) => {
        // Evita recargar el perfil en cada renovación del token
        if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') void apply(session)
      })
      unsubscribe = () => sub.data.subscription.unsubscribe()
    }).catch((e: unknown) => alive && setState({ status: 'error', message: e instanceof Error ? e.message : 'No se pudo conectar' }))
    return () => { alive = false; unsubscribe() }
  }, [])

  const api: AuthApi = {
    state,
    async signIn(email, password) {
      const sb = await getSupabase()
      const { error } = await sb.auth.signInWithPassword({ email, password })
      if (!error) return null
      if (/invalid login/i.test(error.message)) return 'Correo o contraseña incorrectos.'
      if (/email not confirmed/i.test(error.message)) return 'Confirma tu correo antes de entrar.'
      if (error.status === 429) return 'Demasiados intentos. Espera unos minutos.'
      return error.message
    },
    async signOut() {
      const sb = await getSupabase()
      await sb.auth.signOut()
    },
  }

  return <AuthContext.Provider value={api}>{children}</AuthContext.Provider>
}
