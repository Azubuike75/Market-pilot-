import { useEffect, useState } from 'react';
import { getBilling } from '../services/billing.js';

export function usePlan() {
  const [state, setState] = useState({ loading: true, plan: null });
  useEffect(() => {
    let live = true;
    getBilling().then(({ data }) => live && setState({ loading: false, plan: data?.plan ?? null }));
    return () => {
      live = false;
    };
  }, []);
  return state;
}
