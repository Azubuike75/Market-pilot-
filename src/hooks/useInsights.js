import { useCallback, useEffect, useState } from 'react';
import { fetchInsights } from '../services/intelligence.js';

export function useInsights() {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const reload = useCallback(async () => {
    setState((s) => ({ ...s, loading: true }));
    const { data, error } = await fetchInsights();
    setState({ data, error, loading: false });
  }, []);
  useEffect(() => {
    reload();
  }, [reload]);
  return { ...state, reload };
}
