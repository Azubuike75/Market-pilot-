export default function SectionHeader({ title, lead, action, id, inverse = false }) {
  return (
    <div className={`section-head ${inverse ? 'section-head--inverse' : ''}`.trim()}>
      <div className="section-head__text">
        <h2 id={id}>{title}</h2>
        {lead && <p className="lead">{lead}</p>}
      </div>
      {action && <div className="section-head__action">{action}</div>}
    </div>
  );
}
