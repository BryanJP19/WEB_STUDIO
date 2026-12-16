import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { KeyRound, LockKeyhole } from 'lucide-react'
import { Button, Input } from '@/components/ui'
import { Logo } from '@/components/layout'
import { site } from '@/config/site'
import { useAuth } from './AuthProvider'

const loginSchema = z.object({
  email: z.string().trim().email('Correo no válido'),
  password: z.string().min(6, 'Mínimo 6 caracteres'),
})
const resetSchema = z.object({ email: z.string().trim().email('Correo no válido') })
type LoginValues = z.infer<typeof loginSchema>
type ResetValues = z.infer<typeof resetSchema>

function LoginForm({ notice, onForgot }: { notice?: string; onForgot: () => void }) {
  const { signIn } = useAuth()
  const [error, setError] = useState<string | null>(null)
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<LoginValues>({ resolver: zodResolver(loginSchema), defaultValues: { email: '', password: '' } })

  const onSubmit = async (v: LoginValues) => {
    setError(null)
    const msg = await signIn(v.email, v.password)
    if (msg) setError(msg)
  }

  return (
    <form className="adm-auth__card" onSubmit={handleSubmit(onSubmit)} noValidate>
      <Logo name={site.owner} accent="| Panel" to="/admin" />
      <div>
        <h1><LockKeyhole size={20} aria-hidden="true" /> Panel privado</h1>
        <p className="adm-muted">Acceso solo para el equipo de Web Studio.</p>
      </div>
      {(error ?? notice) && <p className="adm-alert" role="alert">{error ?? notice}</p>}
      <Input label="Correo" type="email" autoComplete="username" required error={errors.email?.message} {...register('email')} />
      <Input label="Contraseña" type="password" autoComplete="current-password" required error={errors.password?.message} {...register('password')} />
      <Button type="submit" block loading={isSubmitting}>Entrar</Button>
      <button type="button" className="adm-linkbtn adm-auth__alt" onClick={onForgot}>¿Olvidaste tu contraseña?</button>
    </form>
  )
}

function ForgotForm({ onBack }: { onBack: () => void }) {
  const { requestPasswordReset } = useAuth()
  const [error, setError] = useState<string | null>(null)
  const [sentTo, setSentTo] = useState<string | null>(null)
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<ResetValues>({ resolver: zodResolver(resetSchema), defaultValues: { email: '' } })

  const onSubmit = async (v: ResetValues) => {
    setError(null)
    const msg = await requestPasswordReset(v.email)
    if (msg) setError(msg)
    else setSentTo(v.email)
  }

  return (
    <form className="adm-auth__card" onSubmit={handleSubmit(onSubmit)} noValidate>
      <Logo name={site.owner} accent="| Panel" to="/admin" />
      <div>
        <h1><KeyRound size={20} aria-hidden="true" /> Recuperar contraseña</h1>
        <p className="adm-muted">Te enviaremos un enlace para crear una contraseña nueva.</p>
      </div>
      {error && <p className="adm-alert" role="alert">{error}</p>}
      {sentTo ? (
        <p className="adm-note" role="status">
          Si <strong>{sentTo}</strong> tiene una cuenta, recibirás un correo con el enlace en unos minutos. Revisa también la carpeta de spam. El enlace caduca en 1 hora.
        </p>
      ) : (
        <>
          <Input label="Correo" type="email" autoComplete="username" required error={errors.email?.message} {...register('email')} />
          <Button type="submit" block loading={isSubmitting}>Enviar enlace</Button>
        </>
      )}
      <button type="button" className="adm-linkbtn adm-auth__alt" onClick={onBack}>← Volver a iniciar sesión</button>
    </form>
  )
}

export function LoginPage({ notice }: { notice?: string }) {
  const [mode, setMode] = useState<'login' | 'forgot'>('login')
  return (
    <main className="adm-auth">
      {mode === 'login'
        ? <LoginForm notice={notice} onForgot={() => setMode('forgot')} />
        : <ForgotForm onBack={() => setMode('login')} />}
    </main>
  )
}
