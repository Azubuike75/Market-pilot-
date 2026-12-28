import { contact } from '../data/site.js';

export default function Contact() {
  return (
    <>
      <section className="page-head">
        <div className="container">
          <h1 className="page-title">Contact us</h1>
          <p className="lead">Questions, problems with a payment, or ideas? Reach us directly.</p>
        </div>
      </section>
      <section className="section section--tight">
        <div className="container contact">
          <article className="card contact__card">
            <h2>WhatsApp or call</h2>
            <p><a href={`tel:${contact.phoneTel}`}>{contact.phoneDisplay}</a></p>
            <a className="btn btn--primary" href={contact.whatsapp} target="_blank" rel="noreferrer">Chat on WhatsApp</a>
          </article>
          <article className="card contact__card">
            <h2>Email</h2>
            <p><a href={`mailto:${contact.email}`}>{contact.email}</a></p>
            <a className="btn btn--secondary" href={`mailto:${contact.email}`}>Send an email</a>
          </article>
          <p className="legal__date">
            {contact.operator}, {contact.place}. For payment problems, include the email you signed up with and the date and amount.
          </p>
        </div>
      </section>
    </>
  );
}
