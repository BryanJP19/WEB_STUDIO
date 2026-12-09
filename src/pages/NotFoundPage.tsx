import { Seo } from '@/seo/Seo'
import { PageHeader } from '@/components/layout'
import { Button } from '@/components/ui'

export default function NotFoundPage() {
  return (
    <>
      <Seo title="Página no encontrada" description="La página que buscas no existe o cambió de dirección." path="/404" noindex />
      <PageHeader
        eyebrow="Error 404"
        title="Esta página no existe"
        lead="Puede que el enlace esté mal escrito o que la página haya cambiado de dirección."
        actions={<><Button to="/" size="lg">Ir al inicio</Button><Button to="/servicios" variant="outline" size="lg">Ver servicios</Button></>}
      />
    </>
  )
}
