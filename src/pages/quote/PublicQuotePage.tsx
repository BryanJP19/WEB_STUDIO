import { useEffect, useState } from 'react'
import { useParams } from 'react-router'
import { useForm } from 'react-hook-form'
import { CheckCircle2, MessageCircle, Printer, XCircle } from 'lucide-react'
import { Button, Input, Loader, Textarea } from '@/components/ui'
import { isSupabaseConfigured } from '@/config/env'
import { getSupabase } from '@/services/supabase'
import { waLink } from '@/services/whatsapp'
import { applyHead } from '@/seo/head'
import { formatDOP, formatDate } from '@/utils/format'
import { QuoteDocument, quoteCode, type DocBusiness } from '@/features/admin/components/QuoteDocument'
import './public-quote.css'

interface PublicQuote {
  number: number; title: string; status: string; issue_date: string; valid_until: string; expired: boolean
  notes: string | null; terms: string | null; estimated_days: number | null; responded_at: string | null; response_name: string | null
  client: { name: string; business_name: string | null } | null
  items: { description: string; quantity: number; unit_price: number; unit: string | null; taxable: boolean }[]
  totals: { subtotal: number; discount: number; tax_rate: number; tax: number; total: number; deposit_percent: number; deposit: number }
  business: DocBusiness & { name: string }
}

type Load = { state: 'loading' } | { state: 'missing' } | { state: 'error'; message: string } | { state: 'ok'; quote: PublicQuote }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Página que ve el cliente desde el enlace: sin cuenta, solo con el token. noindex. */
export default function PublicQuotePage() {
  const { token = '' } = useParams()
  const [load, setLoad] = useState<Load>(() => (UUID.test(token) && isSupabaseConfigured ? { state: 'loading' } : { state: 'missing' }))

  useEffect(() => {
    applyHead({ title: 'Cotización', description: 'Cotización privada', path: '/cotizacion', noindex: true })
    // El enlace lleva un token privado: que no salga en el Referer al abrir WhatsApp u otros enlaces
    const meta = document.createElement('meta'); meta.name = 'referrer'; meta.content = 'no-referrer'
    document.head.appendChild(meta)
    return () => meta.remove()
  }, [])

  useEffect(() => {
    if (!UUID.test(token) || !isSupabaseConfigured) return
    let alive = true
    getSupabase()
      .then((sb) => sb.rpc('get_public_quotation', { p_token: token }))
      .then(({ data, error }) => {
        if (!alive) return
        if (error) setLoad({ state: 'error', message: 'No se pudo cargar la cotización. Inténtalo de nuevo en unos minutos.' })
        else if (!data) setLoad({ state: 'missing' })
        else setLoad({ state: 'ok', quote: data as PublicQuote })
      }, () => alive && setLoad({ state: 'error', message: 'No se pudo conectar. Revisa tu conexión.' }))
    return () => { alive = false }
  }, [token])

  if (load.state === 'loading') return <Loader fullscreen label="Cargando cotización…" />
  if (load.state !== 'ok') {
    return (
      <main className="pq pq--empty">
        <div className="pq__card">
          <h1>{load.state === 'missing' ? 'Enlace no disponible' : 'Algo salió mal'}</h1>
          <p>{load.state === 'missing' ? 'Este enlace no es válido o la cotización todavía no está disponible. Pide uno nuevo a quien te la envió.' : load.message}</p>
        </div>
      </main>
    )
  }

  const q = load.quote
  const open = ['enviada', 'vista'].includes(q.status) && !q.expired
  const accepted = ['aceptada', 'convertida'].includes(q.status)
  const wa = q.business?.whatsapp
  return (
    <main className="pq">
      <div className="pq__bar no-print">
        <p><strong>{q.business?.name}</strong> te envió la cotización <strong>{quoteCode(q.number)}</strong></p>
        <Button variant="outline" size="sm" iconLeft={<Printer size={16} />} onClick={() => window.print()}>Imprimir o guardar PDF</Button>
      </div>

      <QuoteDocument
        business={q.business}
        quote={{
          number: q.number, title: q.title, issue_date: q.issue_date, valid_until: q.valid_until, discount: q.totals.discount, notes: q.notes, terms: q.terms,
          tax_rate: q.totals.tax_rate, deposit_percent: q.totals.deposit_percent, estimated_days: q.estimated_days,
          clients: q.client, quotation_items: q.items.map((i, n) => ({ ...i, sort_order: n })),
        }}
      />

      <section className="pq__respond no-print" aria-live="polite">
        {open ? <Respond token={token} quote={q} onDone={(status, name) => setLoad({ state: 'ok', quote: { ...q, status, response_name: name, responded_at: new Date().toISOString() } })} />
          : accepted ? (
            <div className="pq__result is-ok">
              <CheckCircle2 size={28} aria-hidden="true" />
              <div>
                <h2>Cotización aceptada</h2>
                <p>Aceptada por {q.response_name ?? 'el cliente'}{q.responded_at && ` el ${formatDate(q.responded_at.slice(0, 10))}`}. Para empezar, el anticipo es de <strong>{formatDOP(q.totals.deposit)}</strong>{q.business?.payment_info ? '; los datos de pago están en el documento.' : '.'}</p>
              </div>
            </div>
          ) : q.status === 'rechazada' ? (
            <div className="pq__result">
              <XCircle size={28} aria-hidden="true" />
              <div><h2>Cotización no aceptada</h2><p>Gracias por responder. Si quieres ajustar algo, escríbenos.</p></div>
            </div>
          ) : (
            <div className="pq__result">
              <XCircle size={28} aria-hidden="true" />
              <div><h2>Cotización vencida</h2><p>Venció el {formatDate(q.valid_until)}. Pide una actualizada y te la enviamos.</p></div>
            </div>
          )}
        {wa && <Button variant="whatsapp" href={waLink(`Hola, tengo una consulta sobre la cotización ${quoteCode(q.number)} «${q.title}».`, wa)} external iconLeft={<MessageCircle size={18} />}>Escribir por WhatsApp</Button>}
      </section>
    </main>
  )
}

function Respond({ token, quote, onDone }: { token: string; quote: PublicQuote; onDone: (status: string, name: string) => void }) {
  const [error, setError] = useState<string | null>(null)
  const [mode, setMode] = useState<'accept' | 'reject' | null>(null)
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<{ name: string; note: string; agree: boolean }>({ defaultValues: { name: '', note: '', agree: false } })

  const submit = (accept: boolean) => handleSubmit(async (v) => {
    setError(null)
    try {
      const sb = await getSupabase()
      const { error: e } = await sb.rpc('respond_public_quotation', { p_token: token, p_accept: accept, p_name: v.name.trim(), p_note: v.note.trim() || null })
      if (e) { setError(e.message); return }
      onDone(accept ? 'aceptada' : 'rechazada', v.name.trim())
    } catch { setError('No se pudo enviar tu respuesta. Revisa tu conexión e inténtalo de nuevo.') }
  })

  return (
    <form className="pq__form" onSubmit={(e) => e.preventDefault()} noValidate>
      <h2>¿Quieres seguir adelante?</h2>
      <p>Total <strong>{formatDOP(quote.totals.total)}</strong>{quote.totals.deposit_percent > 0 && <> · anticipo para empezar <strong>{formatDOP(quote.totals.deposit)}</strong></>}. Válida hasta el {formatDate(quote.valid_until)}.</p>
      {error && <p className="pq__error" role="alert">{error}</p>}
      <Input label="Tu nombre completo" autoComplete="name" required error={errors.name?.message}
        {...register('name', { required: 'Escribe tu nombre', minLength: { value: 3, message: 'Escribe tu nombre completo' }, maxLength: { value: 120, message: 'Máximo 120 caracteres' } })} />
      <Textarea label="Comentario (opcional)" rows={2} {...register('note', { maxLength: { value: 1000, message: 'Máximo 1000 caracteres' } })} error={errors.note?.message} />
      {mode === 'accept' && (
        <label className="pq__agree">
          <input type="checkbox" {...register('agree', { validate: (v) => v || 'Confirma que aceptas los términos' })} />
          Acepto esta cotización y sus términos.
        </label>
      )}
      {errors.agree?.message && <p className="pq__error">{errors.agree.message}</p>}
      <div className="pq__actions">
        {mode === 'accept'
          ? <Button type="button" loading={isSubmitting} onClick={() => void submit(true)()} iconLeft={<CheckCircle2 size={18} />}>Confirmar aceptación</Button>
          : <Button type="button" onClick={() => setMode('accept')} iconLeft={<CheckCircle2 size={18} />}>Aceptar cotización</Button>}
        {mode === 'reject'
          ? <Button type="button" variant="danger" loading={isSubmitting} onClick={() => void submit(false)()}>Confirmar que no la acepto</Button>
          : <Button type="button" variant="ghost" onClick={() => setMode('reject')}>No la acepto</Button>}
      </div>
    </form>
  )
}
