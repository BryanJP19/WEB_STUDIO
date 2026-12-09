import { studio, type SectionToggles, type TemplateBusiness } from '../shared'

export type RestaurantSection = 'menu' | 'order' | 'story' | 'gallery' | 'reservations' | 'location'

export interface Dish { name: string; description: string; price: number; tags?: string[] }

export interface RestaurantConfig {
  business: TemplateBusiness
  sections?: SectionToggles<RestaurantSection>
  hero: { kicker: string; title: string; text: string }
  menu: { category: string; dishes: Dish[] }[]
  story: { title: string; text: string }
  gallery: { caption: string; color: string }[]
  reservations: { slots: string[]; closedDays: number[] }
  delivery: { note: string }
}

/** Configuración de DEMO: restaurante ficticio, precios ilustrativos */
export const restaurantDemo: RestaurantConfig = {
  business: {
    name: 'Fogón Criollo',
    tagline: 'Cocina dominicana de siempre',
    whatsapp: studio.whatsapp,
    phoneDisplay: '(809) 000-0000',
    address: 'Calle Ejemplo 8, Puerto Plata',
    hours: [{ days: 'Martes a domingo', time: '12:00 m. – 10:00 p. m.' }, { days: 'Lunes', time: 'Cerrado' }],
  },
  hero: { kicker: 'Desde el fogón a tu mesa', title: 'Sabor criollo, hecho con calma', text: 'Platos tradicionales preparados al momento. Pide para llevar por WhatsApp o reserva tu mesa.' },
  menu: [
    { category: 'Entradas', dishes: [
      { name: 'Tostones con guacamole', description: 'Plátano verde crujiente y aguacate fresco.', price: 350, tags: ['Vegetariano'] },
      { name: 'Quipes (6 u.)', description: 'Rellenos de res, con salsa de la casa.', price: 300 },
      { name: 'Yaniqueques', description: 'Crujientes, con dip de ajo.', price: 250, tags: ['Vegetariano'] },
    ] },
    { category: 'Platos fuertes', dishes: [
      { name: 'La bandera', description: 'Arroz, habichuelas, carne guisada y ensalada.', price: 450, tags: ['Favorito'] },
      { name: 'Sancocho', description: 'Siete carnes y víveres, con arroz y aguacate.', price: 550 },
      { name: 'Pescado frito', description: 'Pescado del día con tostones y ensalada.', price: 750 },
      { name: 'Mofongo de chicharrón', description: 'Plátano majado con ajo y caldo.', price: 520 },
    ] },
    { category: 'Bebidas', dishes: [
      { name: 'Morir soñando', description: 'Jugo de naranja y leche.', price: 180 },
      { name: 'Jugo natural', description: 'Chinola, limón o tamarindo.', price: 150 },
      { name: 'Mabí', description: 'Bebida tradicional fría.', price: 120 },
    ] },
    { category: 'Postres', dishes: [
      { name: 'Habichuelas con dulce', description: 'Con galletitas de leche.', price: 200 },
      { name: 'Flan de coco', description: 'Receta de la casa.', price: 220 },
    ] },
  ],
  story: { title: 'Nuestra historia', text: 'Recetas familiares cocinadas a fuego lento, con productos de la zona. Un lugar para comer sin prisa.' },
  gallery: [
    { caption: 'La bandera', color: '#8a4b23' }, { caption: 'Terraza', color: '#3d2a1e' }, { caption: 'Sancocho', color: '#a8652e' },
    { caption: 'Jugos naturales', color: '#d9822b' }, { caption: 'Nuestra cocina', color: '#5b3a24' },
  ],
  reservations: { slots: ['12:00', '13:00', '14:00', '19:00', '20:00', '21:00'], closedDays: [1] },
  delivery: { note: 'Pedidos para recoger o delivery en zonas cercanas (costo según distancia).' },
}
