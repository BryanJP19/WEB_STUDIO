import { useEffect, useState } from 'react';
import { api } from '../../api/client.js';
import { useAuth } from '../../context/AuthContext.jsx';

/** Barbero actual (rol barbero) o selector de barbero (rol admin). */
export function useBarberScope() {
  const { user } = useAuth();
  const isAdmin = user.role === 'admin';
  const [barbers, setBarbers] = useState([]);
  const [barberId, setBarberId] = useState(isAdmin ? null : user.barber_id);

  useEffect(() => {
    if (!isAdmin) return;
    api.get('/admin/barbers').then((list) => {
      setBarbers(list);
      setBarberId((id) => id ?? list[0]?.id ?? null);
    });
  }, [isAdmin]);

  return { isAdmin, barbers, barberId, setBarberId };
}

export function BarberSelect({ scope }) {
  if (!scope.isAdmin) return null;
  return (
    <select className="select" style={{ width: 'auto', minWidth: 200 }} value={scope.barberId ?? ''} aria-label="Barbero"
      onChange={(e) => scope.setBarberId(Number(e.target.value))}>
      {scope.barbers.map((b) => <option key={b.id} value={b.id}>{b.display_name}{b.active ? '' : ' (inactivo)'}</option>)}
    </select>
  );
}
