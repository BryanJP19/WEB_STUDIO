import { CTA } from '@/components/sections'
import { Button } from '@/components/ui'
import { waLink } from '@/services/whatsapp'

export function SiteCTA({ title = '¿Listo para tener una web que trabaje por tu negocio?', text = 'Calcula un estimado en dos minutos o escríbenos directamente. Respondemos con una propuesta clara.', origin = 'cta' }: { title?: string; text?: string; origin?: string }) {
  return (
    <CTA
      title={title}
      text={text}
      actions={
        <>
          <Button to="/solicitar-cotizacion" size="lg">Calcular mi cotización</Button>
          <Button href={waLink('Hola Bryan, quiero información sobre una página web para mi negocio.')} data-origen={origin} variant="outline" size="lg">Escribir por WhatsApp</Button>
        </>
      }
    />
  )
}
