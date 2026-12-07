// A request's state as a badge: an icon and the word together, so it does not rely on colour alone
// (owner, 2026-12-07). `kind`: wait (under review), ok (approved, done), no (declined), fix (changes
// requested), off (withdrawn, cancelled).
const ICON = { wait: '…', ok: '✓', no: '×', fix: '!', off: '−' };
export const STATUS_KIND = { pending: 'wait', applied: 'wait', awaiting_payment: 'wait', preparing: 'wait', approved: 'ok', ordered: 'ok', shipped: 'ok', active: 'ok', rejected: 'no', suspended: 'no', withdrawn: 'off', cancelled: 'off', terminated: 'off', changes: 'fix' };

export default function StatusBadge({ status, label }) {
  const kind = STATUS_KIND[status] || 'wait';
  return (
    <span className={`st-badge st-${kind}`}>
      <span className="st-icon" aria-hidden="true">
        {ICON[kind]}
      </span>
      {label}
    </span>
  );
}
