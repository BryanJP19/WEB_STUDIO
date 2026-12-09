import { studio, type SectionToggles, type TemplateBusiness } from '../shared'

export type EcommerceSection = 'categories' | 'catalog' | 'trust' | 'faq'

export interface Product { id: string; name: string; category: string; price: number; swatch: string; badge?: string; image?: string }

export interface EcommerceConfig {
  business: TemplateBusiness
  sections?: SectionToggles<EcommerceSection>
  hero: { title: string; text: string; promo: string }
  products: Product[]
  trust: { title: string; text: string }[]
  faqs: { question: string; answer: string }[]
  /** Envío: monto fijo de referencia; 0 = a coordinar */
  shipping: { flat: number; freeFrom?: number; note: string }
}

/** Configuración de DEMO: tienda ficticia, productos y precios ilustrativos */
export const ecommerceDemo: EcommerceConfig = {
  business: {
    name: 'Casa Nativa',
    tagline: 'Objetos para el hogar hechos en RD',
    whatsapp: studio.whatsapp,
    phoneDisplay: '(809) 000-0000',
    address: 'Envíos a todo el país',
    hours: [{ days: 'Pedidos', time: '24/7 por WhatsApp' }, { days: 'Despachos', time: 'Lunes a viernes' }],
  },
  hero: { title: 'Hecho a mano, pensado para tu casa', text: 'Elige tus productos, arma el carrito y confirma el pedido por WhatsApp. Sin registros.', promo: 'Envío gratis desde RD$3,500' },
  products: [
    { id: 'p1', name: 'Taza de barro', category: 'Cocina', price: 650, swatch: '#d8b79a', badge: 'Nuevo' },
    { id: 'p2', name: 'Set de 4 posavasos', category: 'Cocina', price: 480, swatch: '#c9a57f' },
    { id: 'p3', name: 'Tabla de caoba', category: 'Cocina', price: 1450, swatch: '#9b6a44' },
    { id: 'p4', name: 'Vela de coco', category: 'Aromas', price: 550, swatch: '#ece2d0', badge: 'Favorito' },
    { id: 'p5', name: 'Difusor de vetiver', category: 'Aromas', price: 890, swatch: '#cfd6c4' },
    { id: 'p6', name: 'Cojín de lino', category: 'Textiles', price: 1200, swatch: '#e2d9c8' },
    { id: 'p7', name: 'Manta tejida', category: 'Textiles', price: 2400, swatch: '#bfae95' },
    { id: 'p8', name: 'Canasta de guano', category: 'Decoración', price: 980, swatch: '#d6bf8e' },
    { id: 'p9', name: 'Jarrón larimar', category: 'Decoración', price: 1850, swatch: '#a9cbd6', badge: 'Edición limitada' },
  ],
  trust: [
    { title: 'Pago al recibir o transferencia', text: 'Coordinas el método al confirmar por WhatsApp.' },
    { title: 'Envíos a todo el país', text: 'Despacho en 24–72 horas laborables.' },
    { title: 'Cambios en 7 días', text: 'Si llega con defecto, lo cambiamos.' },
  ],
  faqs: [
    { question: '¿Cómo compro?', answer: 'Añade productos al carrito y pulsa "Confirmar por WhatsApp". Te respondemos con el total final y el método de pago.' },
    { question: '¿Cuánto cuesta el envío?', answer: 'Tiene un costo fijo de referencia y es gratis a partir del monto indicado. Zonas remotas pueden variar.' },
    { question: '¿Puedo pagar con tarjeta?', answer: 'En esta versión el pago se coordina por WhatsApp. Se puede integrar una pasarela de pago como mejora.' },
  ],
  shipping: { flat: 250, freeFrom: 3500, note: 'El total se confirma por WhatsApp antes de pagar.' },
}
