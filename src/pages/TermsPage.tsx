import { Link } from 'react-router'
import { site } from '@/config/site'
import { pricingDisclaimer } from '@/config/pricing'
import { LegalPage } from './LegalPage'

export default function TermsPage() {
  return (
    <LegalPage title="Términos y condiciones" path="/terminos-y-condiciones" updated="9 de diciembre de 2026"
      description={`Condiciones generales de contratación de los servicios de ${site.name}.`}>
      <p>Estos términos regulan el uso de este sitio y la contratación de los servicios de diseño, desarrollo y mantenimiento web de {site.name}. Cada proyecto se rige además por la cotización aceptada, que prevalece sobre estos términos en caso de diferencia.</p>
      <h2>Precios y cotizaciones</h2>
      <ul>
        <li>Los precios se expresan en pesos dominicanos (RD$). Las conversiones a otras monedas son orientativas.</li>
        <li>Los importes que muestra el cotizador en línea son <strong>estimados preliminares</strong> y no constituyen una oferta vinculante. El precio final se fija en la cotización por escrito.</li>
        <li>{pricingDisclaimer}</li>
      </ul>
      <h2>Pagos</h2>
      <p>Salvo acuerdo distinto, el proyecto inicia con un anticipo y el saldo se paga a la entrega. Los porcentajes y plazos se indican en cada cotización.</p>
      <h2>Alcance y cambios</h2>
      <p>El trabajo incluye lo descrito en la cotización y el número de rondas de ajustes indicado en el paquete. Las funcionalidades o páginas adicionales se cotizan aparte.</p>
      <h2>Contenido del cliente</h2>
      <p>El cliente aporta los textos, imágenes, logotipos y datos de su negocio, y garantiza que tiene derecho a usarlos.</p>
      <h2>Propiedad</h2>
      <p>Una vez pagado el total, el cliente es titular del sitio publicado y de su contenido. Los componentes genéricos reutilizables del estudio pueden seguir usándose en otros proyectos.</p>
      <h2>Mantenimiento</h2>
      <p>Los planes de mantenimiento se pagan por mes adelantado y pueden cancelarse en cualquier momento avisando antes de la siguiente renovación.</p>
      <h2>Servicios de terceros</h2>
      <p>Algunas funciones dependen de proveedores externos (hosting, dominio, Supabase, pasarelas de pago, WhatsApp). Su disponibilidad y sus condiciones dependen de cada proveedor.</p>
      <h2>Posicionamiento en buscadores</h2>
      <p>Aplicamos buenas prácticas de SEO técnico, pero ningún proveedor puede garantizar posiciones concretas en Google.</p>
      <h2>Contacto</h2>
      <p>Para cualquier duda escríbenos por WhatsApp al {site.phoneDisplay}. Consulta también la <Link to="/politica-de-privacidad">política de privacidad</Link>.</p>
    </LegalPage>
  )
}
