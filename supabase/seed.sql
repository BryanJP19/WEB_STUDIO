-- Datos iniciales (catálogo). Ejecutar DESPUÉS de la migración.
-- Precios iniciales = valores de src/config/pricing.ts; edítalos luego desde el panel.

insert into public.settings (id, business_name, owner_name, whatsapp, currency, quote_validity_days, quote_terms)
values (1, 'Bryan Jiménez | Web Studio', 'Bryan Jiménez', '18094050662', 'DOP', 15,
  'Anticipo del 50 % para iniciar y 50 % a la entrega. Dominio, hosting de pago, licencias y servicios de terceros no están incluidos salvo que se indique. Cambios fuera del alcance se cotizan aparte.')
on conflict (id) do nothing;

insert into public.services (slug, name, description, base_price, price_is_from, sort_order) values
  ('landing-pages',           'Landing page',              'Página única orientada a conversión.',                 4500,  true, 1),
  ('paginas-corporativas',    'Página corporativa',        'Sitio de varias páginas para presentar el negocio.',   8500,  true, 2),
  ('tiendas-online',          'Tienda online',             'Catálogo, carrito y pedidos.',                        15000,  true, 3),
  ('sistemas-web',            'Sistema web a medida',      'Paneles, reservas, gestión interna.',                 25000,  true, 4),
  ('automatizacion',          'Automatización',            'Flujos con formularios, WhatsApp, correo y hojas.',    6000,  true, 5),
  ('mantenimiento-web',       'Mantenimiento web',         'Plan mensual (Esencial / Negocio / Premium).',          500,  true, 6)
on conflict (slug) do nothing;

insert into public.templates (slug, name, sector, demo_url) values
  ('corporate',  'Corporativa',    'Empresas y servicios profesionales', '/plantillas/corporate'),
  ('dental',     'Clínica dental', 'Clínicas dentales y centros médicos', '/plantillas/dental'),
  ('restaurant', 'Restaurante',    'Restaurantes y cafeterías',           '/plantillas/restaurant'),
  ('barber',     'Barbería',       'Barberías y salones',                 '/plantillas/barber'),
  ('ecommerce',  'Tienda online',  'Tiendas online',                      '/plantillas/ecommerce')
on conflict (slug) do nothing;
