import { Suspense, useEffect } from 'react'
import { Link, useParams } from 'react-router'
import { applyHead } from '@/seo/head'
import { Loader } from '@/components/ui'
import { templateComponents, templates } from '@/features/templates/registry'
import NotFoundPage from '../NotFoundPage'
import './templates.css'

/** Demo a pantalla completa de una plantilla (sin la navegación del estudio) */
export default function TemplateDemoPage() {
  const { id = '' } = useParams()
  const meta = templates.find((t) => t.id === id)
  useEffect(() => {
    if (meta) applyHead({ title: `Demo ${meta.name}`, description: meta.description, path: `/plantillas/${meta.id}`, noindex: true })
  }, [meta])
  if (!meta) return <NotFoundPage />
  const Template = templateComponents[meta.id]
  return (
    <>
      <div className="demo-bar no-print" role="note">
        <span><strong>Demo</strong> · {meta.name}: negocio y datos ficticios</span>
        <span className="cluster"><Link to="/plantillas">← Todas las plantillas</Link><Link to="/solicitar-cotizacion">Quiero una así</Link></span>
      </div>
      <Suspense fallback={<Loader fullscreen />}><Template /></Suspense>
    </>
  )
}
