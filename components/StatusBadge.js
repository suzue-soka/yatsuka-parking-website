// A request's state as a badge: an icon and the word together, so it does not rely on colour alone
// (owner, 2026-12-07). `kind`: wait (under review), ok (approved, done), no (declined), fix (changes
// requested), off (withdrawn, cancelled).
import { Check, Ellipsis, Minus, X, ExclamationMark } from 'lucide-react';

// SVG icons, not text characters (design-system audit M6, owner 2026-12-21)
const ICON = { wait: Ellipsis, ok: Check, no: X, fix: ExclamationMark, off: Minus };
export const STATUS_KIND = { pending: 'wait', applied: 'wait', approved: 'ok', active: 'ok', rejected: 'no', suspended: 'no', withdrawn: 'off', cancelled: 'off', terminated: 'off', changes: 'fix' };

export default function StatusBadge({ status, label }) {
  const kind = STATUS_KIND[status] || 'wait';
  return (
    <span className={`st-badge st-${kind}`}>
      <span className="st-icon" aria-hidden="true">
        {(() => {
          const Icon = ICON[kind];
          return <Icon size={12} strokeWidth={3} />;
        })()}
      </span>
      {label}
    </span>
  );
}
