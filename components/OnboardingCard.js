import Link from 'next/link';

// Owner's flow (2026-11-30, 2026-12-09): after approval the shop deals with Amano directly (order form,
// payment, delivery), so an approved shop is waiting for Amano's order form (step 2).
const STEP = { approved: 1 };

// Progress from approval to the start of service, with the partner's next step: numbered steps on
// one line, the current one in orange, and one button (owner, 2026-12-06).
export default function OnboardingCard({ status, O }) {
  const i = STEP[status];
  if (!i) return null;
  const t = O.onboarding;
  return (
    <div className="panel panel-next" style={{ marginBottom: 16 }}>
      <h2 className="panel-bar">{t.title}</h2>
      <div className="panel-body">
        <ol className="flow-steps">
          {t.steps.map((label, n) => (
            <li key={label} className={n < i ? 'done' : n === i ? 'current' : undefined} aria-current={n === i ? 'step' : undefined}>
              <span className="flow-steps-n num" aria-hidden="true">{n < i ? '✓' : n + 1}</span>
              <span className="flow-steps-label">{label}</span>
            </li>
          ))}
        </ol>
        <p>
          <strong>{O.status[status]}</strong>：{t.next[status]}
        </p>
        {/* While the shop waits for Amano's order form there is nothing to do on the machines page; the guide
            explains the steps (owner, 2026-12-10) */}
        <Link className="btn btn-primary" href="/portal/guide">
          {t.go}
        </Link>
        {/* Nothing else in the portal points a new shop to the logo upload (owner, 2026-12-06) */}
        <p className="small" style={{ margin: '12px 0 0' }}>
          {t.logoHint[0]}
          <Link href="/portal/company#logo">{O.nav.company}</Link>
          {t.logoHint[1]}
        </p>
      </div>
    </div>
  );
}
