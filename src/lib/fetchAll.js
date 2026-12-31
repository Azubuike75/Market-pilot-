// The database returns a limited number of rows per request, so keep asking until none are left.
// Totals must include every record, not only the newest ones.
export const PAGE = 500;

export async function fetchAll(query) {
  const rows = new Map();
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await query().range(from, from + PAGE - 1);
    if (error) return { data: null, error };
    for (const row of data) rows.set(row.id, row); // a new record can shift one onto two pages
    if (data.length < PAGE) return { data: [...rows.values()], error: null };
  }
}
