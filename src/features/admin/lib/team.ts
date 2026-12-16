import { useQuery } from './data'

export interface TeamMember { id: string; name: string }

/** Nombres del equipo para asignar responsables (rpc team_members: sin correos ni roles) */
export function useTeam() {
  const q = useQuery<TeamMember[]>((sb) => sb.rpc('team_members'), [])
  const team = q.data ?? []
  const nameOf = (id: string | null | undefined) => (id ? team.find((t) => t.id === id)?.name ?? '—' : 'Sin asignar')
  return { team, nameOf, loading: q.loading }
}
