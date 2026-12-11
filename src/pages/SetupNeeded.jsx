import Notice from '../components/ui/Notice.jsx';
import Button from '../components/ui/Button.jsx';

export default function SetupNeeded() {
  return (
    <section className="section">
      <div className="container narrow stack">
        <h1 className="page-title">The backend isn’t connected</h1>
        <Notice title="Supabase keys are missing">
          This build has no <code>VITE_SUPABASE_URL</code> or <code>VITE_SUPABASE_ANON_KEY</code>, so accounts and
          your business data can’t load. Add both as repository variables (GitHub) or in <code>.env.local</code>,
          then build again. The README has the steps.
        </Notice>
        <div><Button to="/" variant="secondary">Back to the website</Button></div>
      </div>
    </section>
  );
}
