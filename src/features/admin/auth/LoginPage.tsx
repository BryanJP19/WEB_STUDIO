import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { KeyRound, LockKeyhole, UserPlus } from 'lucide-react'
import { Button, Input } from '@/components/ui'
import { Logo } from '@/components/layout'
import { site } from '@/config/site'
import { useAuth } from './AuthProvider'

const loginSchema = z.object({
  email: z.string().trim().email('Correo no válido'),
  password: z.string().min(6, 'Mínimo 6 caracteres'),
})
const resetSchema = z.object({ email: z.string().trim().email('Correo no válido') })
const signUpSchema = z.object({
  fullName: z.string().trim().min(2, 'Escribe tu nombre').max(120, 'Máximo 120 caracteres'),
  email: z.string().trim().email('Correo no válido'),
  password: z.string().min(10, 'Mínimo 10 caracteres').max(72, 'Máximo 72 caracteres'),
  confirm: z.string(),
}).refine((v) => v.password === v.confirm, { path: ['confirm'], message: 'Las contraseñas no coinciden' })
type LoginValues = z.infer<typeof loginSchema>
type ResetValues = z.infer<typeof resetSchema>
type SignUpValues = z.infer<typeof signUpSchema>

/** El mismo acceso sirve al panel del equipo y al portal de clientes; cambian textos y destino */
export type AuthArea = 'panel' | 'portal'
const areaText = {
  panel: {
    accent: '| Panel', home: '/admin', title: 'Panel privado', subtitle: 'Acceso solo para el equipo de Web Studio.',
    signupPrompt: '¿Trabajas con nosotros y no tienes cuenta?', signupLink: 'Solicitar acceso', signupTitle: 'Solicitar acceso',
    signupHelp: 'Crea tu cuenta. No podrás ver nada hasta que el administrador te asigne un rol.',
    signupDone: 'Después de confirmarla, el administrador debe aprobar tu acceso; te avisará cuando esté listo.',
  },
  portal: {
    accent: '| Clientes', home: '/portal', title: 'Portal de clientes', subtitle: 'Consulta tus proyectos, cotizaciones y facturas.',
    signupPrompt: '¿Primera vez aquí?', signupLink: 'Crear mi cuenta', signupTitle: 'Crear cuenta de cliente',
    signupHelp: 'Usa el mismo correo con el que trabajamos contigo. Activaremos tu acceso y te avisaremos.',
    signupDone: 'Después de confirmarla, activaremos tu acceso a tu información y te avisaremos.',
  },
} as const

function LoginForm({ area, notice, onForgot, onSignUp }: { area: AuthArea; notice?: string; onForgot: () => void; onSignUp: () => void }) {
  const t = areaText[area]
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
      <Logo name={site.owner} accent={t.accent} to={t.home} />
      <div>
        <h1><LockKeyhole size={20} aria-hidden="true" /> {t.title}</h1>
        <p className="adm-muted">{t.subtitle}</p>
      </div>
      {(error ?? notice) && <p className="adm-alert" role="alert">{error ?? notice}</p>}
      <Input label="Correo" type="email" autoComplete="username" required error={errors.email?.message} {...register('email')} />
      <Input label="Contraseña" type="password" autoComplete="current-password" required error={errors.password?.message} {...register('password')} />
      <Button type="submit" block loading={isSubmitting}>Entrar</Button>
      <button type="button" className="adm-linkbtn adm-auth__alt" onClick={onForgot}>¿Olvidaste tu contraseña?</button>
      <p className="adm-auth__switch adm-muted">{t.signupPrompt} <button type="button" className="adm-linkbtn" onClick={onSignUp}>{t.signupLink}</button></p>
    </form>
  )
}

function SignUpForm({ area, onBack }: { area: AuthArea; onBack: () => void }) {
  const t = areaText[area]
  const { signUp } = useAuth()
  const [error, setError] = useState<string | null>(null)
  const [sentTo, setSentTo] = useState<string | null>(null)
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<SignUpValues>({ resolver: zodResolver(signUpSchema), defaultValues: { fullName: '', email: '', password: '', confirm: '' } })

  const onSubmit = async (v: SignUpValues) => {
    setError(null)
    const r = await signUp(v.fullName, v.email, v.password, t.home)
    if (r.error) setError(r.error)
    else if (r.needsConfirmation) setSentTo(v.email)
    // Si no hace falta confirmar, la sesión se abre sola y se muestra «pendiente de aprobación»
  }

  return (
    <form className="adm-auth__card" onSubmit={handleSubmit(onSubmit)} noValidate>
      <Logo name={site.owner} accent={t.accent} to={t.home} />
      <div>
        <h1><UserPlus size={20} aria-hidden="true" /> {t.signupTitle}</h1>
        <p className="adm-muted">{t.signupHelp}</p>
      </div>
      {error && <p className="adm-alert" role="alert">{error}</p>}
      {sentTo ? (
        <p className="adm-note" role="status">
          Te enviamos un correo a <strong>{sentTo}</strong> para confirmar la cuenta. {t.signupDone}
        </p>
      ) : (
        <>
          <Input label="Nombre completo" autoComplete="name" required error={errors.fullName?.message} {...register('fullName')} />
          <Input label="Correo" type="email" autoComplete="email" required error={errors.email?.message} {...register('email')} />
          <Input label="Contraseña" type="password" autoComplete="new-password" required hint="Mínimo 10 caracteres." error={errors.password?.message} {...register('password')} />
          <Input label="Repite la contraseña" type="password" autoComplete="new-password" required error={errors.confirm?.message} {...register('confirm')} />
          <Button type="submit" block loading={isSubmitting}>Crear cuenta</Button>
        </>
      )}
      <button type="button" className="adm-linkbtn adm-auth__alt" onClick={onBack}>← Ya tengo cuenta</button>
    </form>
  )
}

function ForgotForm({ area, onBack }: { area: AuthArea; onBack: () => void }) {
  const t = areaText[area]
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
      <Logo name={site.owner} accent={t.accent} to={t.home} />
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

export function LoginPage({ notice, area = 'panel' }: { notice?: string; area?: AuthArea }) {
  const [mode, setMode] = useState<'login' | 'forgot' | 'signup'>('login')
  return (
    <main className="adm-auth">
      {mode === 'login' && <LoginForm area={area} notice={notice} onForgot={() => setMode('forgot')} onSignUp={() => setMode('signup')} />}
      {mode === 'forgot' && <ForgotForm area={area} onBack={() => setMode('login')} />}
      {mode === 'signup' && <SignUpForm area={area} onBack={() => setMode('login')} />}
    </main>
  )
}
