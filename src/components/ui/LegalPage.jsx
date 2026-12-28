import { legalUpdated } from '../../data/site.js';

// Shared layout for the policy pages. `sections` is [{ title, body: [string | string[]] }]; an array is a bullet list.
export default function LegalPage({ title, intro, sections }) {
  return (
    <>
      <section className="page-head">
        <div className="container">
          <h1 className="page-title">{title}</h1>
          <p className="lead">{intro}</p>
          <p className="legal__date">Last updated {legalUpdated}</p>
        </div>
      </section>
      <section className="section section--tight">
        <div className="container legal">
          {sections.map((s, i) => (
            <section key={s.title} aria-labelledby={`l${i}`}>
              <h2 id={`l${i}`}>{s.title}</h2>
              {s.body.map((b, j) =>
                Array.isArray(b) ? (
                  <ul key={j}>{b.map((li) => <li key={li}>{li}</li>)}</ul>
                ) : (
                  <p key={j}>{b}</p>
                ),
              )}
            </section>
          ))}
        </div>
      </section>
    </>
  );
}
