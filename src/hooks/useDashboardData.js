import { useEffect, useState } from 'react';
import { fetchDashboardData } from '../services/dashboard.js';

export function useDashboardData() {
  const [data, setData] = useState(null);

  useEffect(() => {
    let cancelled = false;
    fetchDashboardData().then((result) => {
      if (!cancelled) setData(result);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return { data, loading: !data, isDemo: data ? data.source === 'demo' : true };
}
