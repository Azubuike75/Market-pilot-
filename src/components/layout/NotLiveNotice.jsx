import Notice from '../ui/Notice.jsx';
import Button from '../ui/Button.jsx';

// Shown after a form is submitted while accounts are not connected.
export default function NotLiveNotice({ title, children }) {
  return (
    <div className="stack">
      <Notice title={title}>{children}</Notice>
      <Button to="/dashboard" variant="secondary" block>
        Explore the demonstration dashboard
      </Button>
    </div>
  );
}
