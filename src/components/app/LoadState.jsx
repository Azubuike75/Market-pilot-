import Notice from '../ui/Notice.jsx';

// Shows a skeleton while loading and a clear message if loading failed.
export default function LoadState({ loading, error, children }) {
  if (error) {
    return (
      <Notice tone="warning" title="We couldn’t load your data" role="alert">
        {error.message} If you have just set up the database, check that the schema was run in Supabase.
      </Notice>
    );
  }
  if (loading) return <div className="skeleton" style={{ height: 220 }} />;
  return children;
}
