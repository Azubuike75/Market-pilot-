import StatCards from './StatCards.jsx';
import SalesChartCard from './SalesChartCard.jsx';
import LowStockCard from './LowStockCard.jsx';
import Badge from '../ui/Badge.jsx';
import Icon from '../ui/Icon.jsx';
import { useDashboardData } from '../../hooks/useDashboardData.js';
import { DEMO_NOTICE, DEMO_BUSINESS } from '../../data/demo.js';
import { formatNaira } from '../../lib/format.js';

// Compact dashboard used in the homepage hero.
export default function DashboardPreviewFrame() {
  const { data } = useDashboardData();
  return (
    <div className="preview-wrap">
      <div className="preview" aria-label="Dashboard preview with demonstration data">
        <div className="preview__bar">
          <div>
            <p className="preview__title">Overview</p>
            <p className="preview__sub">{DEMO_BUSINESS}</p>
          </div>
          <Badge tone="purple">{DEMO_NOTICE}</Badge>
        </div>
        <StatCards stats={data?.stats} />
        <SalesChartCard demo series={data?.series} ranges={['week']} initial="week" />
        <LowStockCard items={data?.lowStock} limit={2} />
      </div>
      <div className="float-card float-card--top" aria-hidden="true">
        <span className="float-card__icon float-card__icon--green">
          <Icon name="check" size={16} />
        </span>
        <div>
          <strong>Payment recorded</strong>
          <span>{formatNaira(48500)} · bank transfer</span>
        </div>
      </div>
    </div>
  );
}
