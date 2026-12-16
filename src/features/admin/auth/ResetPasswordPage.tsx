import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { KeyRound } from 'lucide-react'
import { Button, Input } from '@/components/ui'
import { Logo } from '@/components/layout'
import { site } from '@/config/site'
import { useAuth } from './AuthProvider'

const schema = z.object({
  password: z.string().min(10, 'Mínimo 10 caracteres').max(72, 'Máximo 72 caracteres'),
  confirm: z.string(),
}).refine((v) => v.password === v.confirm, { path: ['confirm'], message: 'Las contraseñas no coinciden' })
type Values = z.infer<typeof schema>

/** Se muestra al llegar desde el enlace del correo de recuperación */
export function ResetPasswordPage({ email }: { email?: string }) {
  const { updatePassword, signOut } = useAuth()
  const [error, setError] = useState<string | null>(null)
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { password: '', confirm: '' } })

  const onSubmit = async (v: Values) => {
    setError(null)
    const msg = await updatePassword(v.password)
    if (msg) setError(msg)
  }

  return (
    <main className="adm-auth">
      <form className="adm-auth__card" onSubmit={handleSubmit(onSubmit)} noValidate>
        <Logo name={site.owner} accent="| Panel" to="/admin" />
        <div>
          <h1><KeyRound size={20} aria-hidden="true" /> Contraseña nueva</h1>
          {email && <p className="adm-muted">Para {email}</p>}
        </div>
        {error && <p className="adm-alert" role="alert">{error}</p>}
        {/* Campo oculto para que el gestor de contraseñas asocie la clave al usuario */}
        <input type="email" name="username" autoComplete="username" value={email ?? ''} readOnly hidden />
        <Input label="Contraseña nueva" type="password" autoComplete="new-password" required hint="Mínimo 10 caracteres. Usa una frase o un gestor de contraseñas." error={errors.password?.message} {...register('password')} />
        <Input label="Repite la contraseña" type="password" autoComplete="new-password" required error={errors.confirm?.message} {...register('confirm')} />
        <Button type="submit" block loading={isSubmitting}>Guardar contraseña</Button>
        <button type="button" className="adm-linkbtn adm-auth__alt" onClick={() => void signOut()}>Cancelar</button>
      </form>
    </main>
  )
}
