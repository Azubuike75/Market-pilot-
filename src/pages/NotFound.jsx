import Button from '../components/ui/Button.jsx';

export default function NotFound() {
  return (
    <section className="section">
      <div className="container narrow">
        <h1 className="page-title">We can’t find that page</h1>
        <p className="lead">The link may be wrong or the page may have moved.</p>
        <div className="actions">
          <Button to="/" size="lg">Go to the homepage</Button>
          <Button to="/features" variant="secondary" size="lg">Explore features</Button>
        </div>
      </div>
    </section>
  );
}
