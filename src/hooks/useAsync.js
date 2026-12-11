import { useEffect, useState } from 'react';

// Runs an async function when `key` changes. Returns { data, error, loading }.
export function useAsync(fn, key) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  useEffect(() => {
    let cancelled = false;
    setState((s) => ({ ...s, loading: true }));
    fn().then((res) => {
      if (!cancelled) setState({ data: res.data, error: res.error, loading: false });
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return state;
}
