// Dashboard data service. Today it returns clearly labelled demonstration data.
// Future: replace the body with Supabase queries (orders, payments, products)
// and return the same shape with source: 'live'.
import { getDemoData } from '../data/demo.js';

export async function fetchDashboardData() {
  return { ...getDemoData(), source: 'demo' };
}
