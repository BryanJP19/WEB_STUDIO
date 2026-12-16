import { useState } from 'react'
import { ListChecks } from 'lucide-react'
import { formatDOP, formatDate, toISODate } from '@/utils/format'
import { businessTypes } from '@/config/pricing'
import { ResourcePage, type ResourceConfig, type Row } from '../components/ResourcePage'
import { StatCard, StatusBadge } from '../components/AdminPage'
import { ServiceFeaturesModal } from './ServiceFeaturesModal'
import { clientKinds, normalizeRnc } from '../lib/crm'
import { activeProjectStatuses, clientStatus, maintenancePlanLabels, maintenanceStatus, projectStatus, toOptions } from '../lib/labels'

const money = (v: unknown) => formatDOP(Number(v ?? 0))
const date = (v: unknown) => (v ? formatDate(String(v)) : '—')
const rel = (r: Row, key: string, label = 'name') => ((r[key] as Record<string, string> | null)?.[label] ?? '—')
const slugify = (v: unknown) => String(v ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '')

export const clientsConfig: ResourceConfig = {
  table: 'clients', title: 'Clientes', singular: 'Cliente',
  description: 'Personas y empresas con las que trabajas o que han pedido información. Abre uno para ver contactos, seguimientos e historial.',
  perm: 'crm',
  searchKeys: ['name', 'business_name', 'phone', 'email', 'rnc'],
  filter: { key: 'status', label: 'Estado', options: toOptions(clientStatus) },
  defaults: { status: 'prospecto', kind: 'persona' },
  rowLink: (r) => `/admin/clientes/${r.id}`,
  columns: [
    { key: 'name', label: 'Nombre' },
    { key: 'business_name', label: 'Negocio', render: (r) => String(r.business_name ?? '—') },
    { key: 'phone', label: 'Teléfono', render: (r) => String(r.phone ?? '—') },
    { key: 'status', label: 'Estado', render: (r) => <StatusBadge map={clientStatus} value={r.status as string} /> },
    { key: 'created_at', label: 'Alta', render: (r) => date(String(r.created_at ?? '').slice(0, 10)) },
  ],
  fields: clientFields(),
  beforeSave: (v) => ({ ...v, rnc: normalizeRnc(v.rnc).value }),
  validate: (v) => normalizeRnc(v.rnc).error ?? null,
}

/** Campos del cliente (lista y ficha usan los mismos) */
export function clientFields() {
  return [
    { name: 'name', label: 'Nombre de contacto', required: true, maxLength: 120 },
    { name: 'kind', label: 'Tipo', type: 'select' as const, options: toOptions(clientKinds), required: true },
    { name: 'business_name', label: 'Negocio / razón social' },
    { name: 'rnc', label: 'RNC o cédula', hint: 'Solo si factura a nombre del negocio. 9 u 11 dígitos.' },
    { name: 'business_type', label: 'Tipo de negocio', type: 'select' as const, options: [...businessTypes] },
    { name: 'status', label: 'Estado', type: 'select' as const, options: toOptions(clientStatus), required: true },
    { name: 'phone', label: 'Teléfono / WhatsApp', type: 'tel' as const },
    { name: 'email', label: 'Correo', type: 'email' as const },
    { name: 'city', label: 'Ciudad' },
    { name: 'address', label: 'Dirección' },
    { name: 'website', label: 'Sitio web', type: 'url' as const },
    { name: 'source', label: 'Origen', hint: 'Referido, Instagram, web…' },
    { name: 'notes', label: 'Notas', type: 'textarea' as const },
  ]
}

export const projectsConfig: ResourceConfig = {
  table: 'projects', title: 'Proyectos', singular: 'Proyecto',
  description: 'Del prospecto a la entrega. Abre un proyecto para ver tareas, pagos y bitácora.',
  select: '*, clients(name)',
  searchKeys: ['name'],
  filter: { key: 'status', label: 'Estado', options: toOptions(projectStatus) },
  defaults: { status: 'prospecto', agreed_amount: 0 },
  rowLink: (r) => `/admin/proyectos/${r.id}`,
  summary: (rows) => (
    <div className="adm-stats">
      <StatCard label="En curso" value={rows.filter((r) => activeProjectStatuses.includes(String(r.status))).length} />
      <StatCard label="Por iniciar" value={rows.filter((r) => ['prospecto', 'cotizacion'].includes(String(r.status))).length} />
      <StatCard label="Completados / entregados" value={rows.filter((r) => ['completado', 'entregado'].includes(String(r.status))).length} tone="success" />
    </div>
  ),
  columns: [
    { key: 'name', label: 'Proyecto' },
    { key: 'client', label: 'Cliente', render: (r) => rel(r, 'clients') },
    { key: 'status', label: 'Estado', render: (r) => <StatusBadge map={projectStatus} value={r.status as string} /> },
    { key: 'agreed_amount', label: 'Acordado', align: 'end', render: (r) => money(r.agreed_amount) },
    { key: 'due_date', label: 'Entrega', render: (r) => date(r.due_date) },
  ],
  fields: [
    { name: 'name', label: 'Nombre del proyecto', required: true, maxLength: 160 },
    { name: 'client_id', label: 'Cliente', relation: { table: 'clients', label: 'name' }, required: true },
    { name: 'status', label: 'Estado', type: 'select', options: toOptions(projectStatus), required: true },
    { name: 'service_id', label: 'Servicio', relation: { table: 'services', label: 'name' } },
    { name: 'template_id', label: 'Plantilla base', relation: { table: 'templates', label: 'name' } },
    { name: 'agreed_amount', label: 'Monto acordado (RD$)', type: 'number', min: 0, required: true },
    { name: 'start_date', label: 'Inicio', type: 'date' },
    { name: 'due_date', label: 'Entrega estimada', type: 'date' },
    { name: 'delivered_at', label: 'Entregado el', type: 'date' },
    { name: 'site_url', label: 'URL del sitio', type: 'url' },
    { name: 'repo_url', label: 'Repositorio', type: 'url' },
    { name: 'notes', label: 'Notas', type: 'textarea' },
  ],
}

function ServiceFeaturesAction({ row }: { row: Row }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className="icon-btn" onClick={() => setOpen(true)} aria-label={`Características de ${String(row.name)}`}><ListChecks size={16} /></button>
      {open && <ServiceFeaturesModal serviceId={row.id} serviceName={String(row.name)} onClose={() => setOpen(false)} />}
    </>
  )
}

export const servicesConfig: ResourceConfig = {
  table: 'services', title: 'Servicios', singular: 'Servicio',
  description: 'Catálogo interno y precios base (sugeridos en cotizaciones). Los precios de la web pública están en src/config/pricing.ts: mantenlos alineados.',
  order: { column: 'sort_order', ascending: true },
  searchKeys: ['name', 'slug'],
  defaults: { active: true, price_is_from: true, sort_order: 0, base_price: 0 },
  rowActions: (r) => <ServiceFeaturesAction row={r} />,
  columns: [
    { key: 'name', label: 'Servicio' },
    { key: 'slug', label: 'Slug' },
    { key: 'base_price', label: 'Precio base', align: 'end', render: (r) => `${r.price_is_from ? 'Desde ' : ''}${money(r.base_price)}` },
    { key: 'active', label: 'Activo', render: (r) => (r.active ? 'Sí' : 'No') },
  ],
  fields: [
    { name: 'name', label: 'Nombre', required: true },
    { name: 'slug', label: 'Slug', required: true, hint: 'minúsculas y guiones: landing-pages' },
    { name: 'base_price', label: 'Precio base (RD$)', type: 'number', min: 0, required: true },
    { name: 'sort_order', label: 'Orden', type: 'number' },
    { name: 'price_is_from', label: 'Mostrar como «desde»', type: 'checkbox' },
    { name: 'active', label: 'Activo', type: 'checkbox' },
    { name: 'description', label: 'Descripción', type: 'textarea' },
  ],
  beforeSave: (v) => ({ ...v, slug: slugify(v.slug) }),
}

export const templatesConfig: ResourceConfig = {
  table: 'templates', title: 'Plantillas', singular: 'Plantilla',
  description: 'Plantillas base reutilizables. Las demos públicas están en /plantillas.',
  order: { column: 'name', ascending: true },
  searchKeys: ['name', 'sector', 'slug'],
  defaults: { active: true },
  columns: [
    { key: 'name', label: 'Plantilla' },
    { key: 'sector', label: 'Sector', render: (r) => String(r.sector ?? '—') },
    { key: 'demo_url', label: 'Demo', render: (r) => (r.demo_url ? <a href={String(r.demo_url)} target="_blank" rel="noopener noreferrer">Abrir ↗</a> : '—') },
    { key: 'active', label: 'Activa', render: (r) => (r.active ? 'Sí' : 'No') },
  ],
  fields: [
    { name: 'name', label: 'Nombre', required: true },
    { name: 'slug', label: 'Slug', required: true },
    { name: 'sector', label: 'Sector' },
    { name: 'demo_url', label: 'URL de demo', hint: '/plantillas/dental o URL completa' },
    { name: 'active', label: 'Activa', type: 'checkbox' },
    { name: 'description', label: 'Descripción', type: 'textarea' },
  ],
  beforeSave: (v) => ({ ...v, slug: slugify(v.slug) }),
}

export const maintenanceConfig: ResourceConfig = {
  table: 'maintenance_contracts', title: 'Mantenimiento', singular: 'Contrato',
  description: 'Planes mensuales. Cada cobro mensual se registra en Finanzas como ingreso.',
  select: '*, clients(name), projects(name)',
  searchKeys: ['plan', 'notes'],
  filter: { key: 'status', label: 'Estado', options: toOptions(maintenanceStatus) },
  defaults: { status: 'activo', plan: 'esencial', monthly_fee: 500, billing_day: 1, start_date: toISODate(new Date()) },
  summary: (rows) => {
    const active = rows.filter((r) => r.status === 'activo')
    return (
      <div className="adm-stats">
        <StatCard label="Contratos activos" value={active.length} />
        <StatCard label="Cuotas mensuales activas" value={money(active.reduce((s, r) => s + Number(r.monthly_fee ?? 0), 0))} hint="Esperado cada mes; no es ingreso hasta cobrarse" tone="accent" />
      </div>
    )
  },
  columns: [
    { key: 'client', label: 'Cliente', render: (r) => rel(r, 'clients') },
    { key: 'project', label: 'Proyecto', render: (r) => rel(r, 'projects') },
    { key: 'plan', label: 'Plan', render: (r) => maintenancePlanLabels[String(r.plan)] ?? String(r.plan) },
    { key: 'monthly_fee', label: 'Cuota', align: 'end', render: (r) => money(r.monthly_fee) },
    { key: 'billing_day', label: 'Día de cobro' },
    { key: 'status', label: 'Estado', render: (r) => <StatusBadge map={maintenanceStatus} value={r.status as string} /> },
  ],
  fields: [
    { name: 'client_id', label: 'Cliente', relation: { table: 'clients', label: 'name' }, required: true },
    { name: 'project_id', label: 'Proyecto', relation: { table: 'projects', label: 'name' } },
    { name: 'plan', label: 'Plan', type: 'select', options: toOptions(maintenancePlanLabels), required: true },
    { name: 'monthly_fee', label: 'Cuota mensual (RD$)', type: 'number', min: 0, required: true },
    { name: 'billing_day', label: 'Día de cobro (1–28)', type: 'number', min: 1, max: 28, required: true },
    { name: 'status', label: 'Estado', type: 'select', options: toOptions(maintenanceStatus), required: true },
    { name: 'start_date', label: 'Inicio', type: 'date', required: true },
    { name: 'end_date', label: 'Fin', type: 'date' },
    { name: 'notes', label: 'Notas', type: 'textarea' },
  ],
}

export const ClientsPage = () => <ResourcePage config={clientsConfig} />
export const ProjectsPage = () => <ResourcePage config={projectsConfig} />
export const ServicesAdminPage = () => <ResourcePage config={servicesConfig} />
export const TemplatesAdminPage = () => <ResourcePage config={templatesConfig} />
export const MaintenancePage = () => <ResourcePage config={maintenanceConfig} />
