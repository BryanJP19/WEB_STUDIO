import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { LockKeyhole } from 'lucide-react'
import { Button, Input } from '@/components/ui'
import { Logo } from '@/components/layout'
import { site } from '@/config/site'
import { useAuth } from './AuthProvider'

const schema = z.object({
  email: z.string().trim().email('Correo no válido'),
  password: z.string().min(6, 'Mínimo 6 caracteres'),
})
type Values = z.infer<typeof schema>

export function LoginPage() {
  const { signIn } = useAuth()
  const [error, setError] = useState<string | null>(null)
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { email: '', password: '' } })

  const onSubmit = async (v: Values) => {
    setError(null)
    const msg = await signIn(v.email, v.password)
    if (msg) setError(msg)
  }

  return (
    <main className="adm-auth">
      <form className="adm-auth__card" onSubmit={handleSubmit(onSubmit)} noValidate>
        <Logo name={site.owner} accent="| Panel" to="/admin" />
        <div>
          <h1><LockKeyhole size={20} aria-hidden="true" /> Panel privado</h1>
          <p className="adm-muted">Acceso solo para administradores.</p>
        </div>
        {error && <p className="adm-alert" role="alert">{error}</p>}
        <Input label="Correo" type="email" autoComplete="username" required error={errors.email?.message} {...register('email')} />
        <Input label="Contraseña" type="password" autoComplete="current-password" required error={errors.password?.message} {...register('password')} />
        <Button type="submit" block loading={isSubmitting}>Entrar</Button>
      </form>
    </main>
  )
}
