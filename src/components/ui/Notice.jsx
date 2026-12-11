import Icon from './Icon.jsx';

export default function Notice({ tone = 'info', title, children, role = 'status' }) {
  return (
    <div className={`notice notice--${tone}`} role={role}>
      <Icon name={tone === 'warning' ? 'alert' : 'info'} size={20} className="notice__icon" />
      <div>
        {title && <p className="notice__title">{title}</p>}
        <div className="notice__body">{children}</div>
      </div>
    </div>
  );
}
