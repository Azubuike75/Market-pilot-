import { useCallback, useEffect, useState } from 'react';
import { loadWorkspace } from '../services/data.js';

// Loads the signed-in business's data. `reload()` refreshes without flashing a spinner.
export function useWorkspace() {
  const [state, setState] = useState({ data: null, error: null, loading: true });

  const reload = useCallback(async () => {
    const result = await loadWorkspace();
    setState({ data: result.data, error: result.error, loading: false });
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  return { ...state, reload };
}
