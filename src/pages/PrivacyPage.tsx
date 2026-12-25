import { Link } from 'react-router'
import { site } from '@/config/site'
import { LegalPage } from './LegalPage'

export default function PrivacyPage() {
  return (
    <LegalPage title="Política de privacidad" path="/politica-de-privacidad" updated="9 de diciembre de 2026"
      description={`Cómo ${site.name} recopila, usa y protege los datos personales enviados desde este sitio web.`}>
      <p>En {site.name} respetamos tu privacidad. Esta política explica qué datos recogemos en este sitio, para qué los usamos y cuáles son tus derechos, conforme a la Ley n.º 172-13 de la República Dominicana sobre protección de datos de carácter personal.</p>
      <h2>Responsable</h2>
      <p>{site.legalName}, contacto por WhatsApp al {site.phoneDisplay}{site.email && <> o en {site.email}</>}.</p>
      <h2>Datos que recogemos</h2>
      <ul>
        <li><strong>Formularios de contacto y cotización:</strong> nombre, teléfono, correo (opcional), tipo de negocio, descripción del proyecto y opciones elegidas en el cotizador.</li>
        <li><strong>Mensajes de WhatsApp:</strong> cuando decides escribirnos, la conversación queda sujeta también a la política de privacidad de WhatsApp.</li>
        <li><strong>Asistente con inteligencia artificial (si está activo):</strong> los mensajes que escribes en el chat se guardan con la conversación y se envían a Google (Gemini) para generar la respuesta. Según las condiciones del proveedor, en su nivel gratuito Google puede usar ese contenido para mejorar sus productos, por lo que no debes escribir contraseñas, datos bancarios ni información sensible. Si nos dejas tu nombre y teléfono en el chat, los registramos como una solicitud.</li>
        <li><strong>Datos de uso anónimos:</strong> usamos Vercel Analytics para contar visitas y clics, sin cookies y sin identificarte personalmente.</li>
        <li><strong>Preferencias en tu navegador:</strong> el idioma y la moneda elegidos, y las tasas de cambio, se guardan en el almacenamiento local de tu propio dispositivo.</li>
      </ul>
      <h2>Para qué los usamos</h2>
      <ul>
        <li>Responder tus consultas y preparar cotizaciones.</li>
        <li>Gestionar la relación comercial si contratas un servicio.</li>
        <li>Mejorar el sitio a partir de estadísticas agregadas.</li>
      </ul>
      <p>No vendemos ni cedemos tus datos a terceros con fines publicitarios.</p>
      <h2>Dónde se almacenan</h2>
      <p>Las solicitudes enviadas por formulario se guardan en una base de datos alojada en Supabase con acceso restringido al administrador del estudio. El sitio se aloja en Vercel. Ambos proveedores pueden procesar datos fuera de la República Dominicana con medidas de seguridad estándar del sector.</p>
      <h2>Conservación</h2>
      <p>Conservamos los datos de prospectos durante el tiempo necesario para atender la solicitud y, como máximo, 24 meses si no se convierte en un proyecto. Los datos de clientes se conservan mientras dure la relación comercial y el tiempo exigido por las obligaciones fiscales.</p>
      <h2>Tus derechos</h2>
      <p>Puedes solicitar el acceso, la rectificación o la eliminación de tus datos escribiéndonos por los canales indicados arriba. Responderemos en un plazo razonable.</p>
      <h2>Cambios</h2>
      <p>Podemos actualizar esta política; la fecha de la última versión aparece al inicio. Consulta también los <Link to="/terminos-y-condiciones">términos y condiciones</Link>.</p>
    </LegalPage>
  )
}
