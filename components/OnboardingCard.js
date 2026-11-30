import Link from 'next/link';

// Owner's flow (2026-11-30): after approval the shop deals with Amano directly (order form, payment,
// delivery), so an approved shop is waiting for Amano's order form (step 2). The older statuses
// awaiting_payment and preparing are kept for records made before that.
const STEP = { approved: 1, awaiting_payment: 2, preparing: 3 };

// Progress from approval to the start of service, with the partner's next step.
export default function OnboardingCard({ status, O }) {
  const i = STEP[status];
  if (!i) return null;
  const t = O.onboarding;
  return (
    <div className="card" style={{ marginBottom: 16, borderColor: 'var(--orange)' }}>
      <h2 style={{ marginTop: 0, fontSize: 20 }}>{t.title}</h2>
      <ol className="progress">
        {t.steps.map((label, n) => (
          <li key={label} className={n < i ? 'done' : n === i ? 'current' : undefined} aria-current={n === i ? 'step' : undefined}>
            {label}
          </li>
        ))}
      </ol>
      <p>
        <strong>{O.status[status]}</strong>：{t.next[status]}
      </p>
      <Link className="btn btn-primary" href="/portal/billing">
        {t.go}
      </Link>
    </div>
  );
}
