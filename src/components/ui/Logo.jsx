import { Link } from '../../lib/router.jsx';

export function LogoMark({ size = 36, inverse = false }) {
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" aria-hidden="true" focusable="false">
      <rect width="36" height="36" rx="10" fill={inverse ? '#FFFFFF' : '#0F1A47'} />
      <path d="M9 26V12l9 8 9-8" stroke={inverse ? '#0F1A47' : '#fff'} strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M22 12h5v5" stroke={inverse ? '#6035E0' : '#A58BFF'} strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function Logo({ inverse = false, to = '/' }) {
  return (
    <Link to={to} className={`logo ${inverse ? 'logo--inverse' : ''}`.trim()} aria-label="MarketPilot home">
      <LogoMark inverse={inverse} />
      <span className="logo__word">
        <span>Market</span>
        <span className="logo__pilot">Pilot</span>
      </span>
    </Link>
  );
}
