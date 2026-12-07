import { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../api/client.js';
import { setCurrency } from '../utils/format.js';

const ConfigContext = createContext(null);

export function ConfigProvider({ children }) {
  const [config, setConfig] = useState(null);
  const [error, setError] = useState(null);

  const load = () =>
    api.get('/public/config')
      .then((c) => { setCurrency(c.currency); setConfig(c); setError(null); })
      .catch((e) => setError(e));

  useEffect(() => { load(); }, []);
  return <ConfigContext.Provider value={{ config, error, reload: load }}>{children}</ConfigContext.Provider>;
}

export const useConfig = () => useContext(ConfigContext);
