'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { useLang } from '@/components/LangProvider';
import { appText } from '@/lib/content/app';
import { readLangCookie, rememberLang } from '@/lib/lang';
import { safeNext } from '@/lib/safe-next';
import { beginSecondStep, resendLoginCode, verifyLoginCode, confirmAppStep } from '@/lib/actions/login';

// Second login step (owner, 2026-12-13).
// Shops: a 6-digit code by email, or their authenticator app if they registered one; a remembered device skips
// this screen for 30 days. Admins: authenticator app (TOTP) as before. First visit with the app: register it by
// scanning the QR code. Afterwards: enter the 6-digit code.
// Shops register the app only after the email code (security audit finding 1, 2026-12-16): an app registered from a
// session that passed only the password is refused by the database (lib/actions/login.js confirmAppStep).
function Mfa() {
  const router = useRouter();
  const params = useSearchParams();
  const { mfa: t, login } = appText(useLang());
  const [state, setState] = useState({ loading: true });
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  // On a phone the QR code cannot be scanned by the app on the same phone (owner, 2026-12-06):
  // a touch screen gets a button that opens the authenticator app, and the key can be copied.
  const [touch, setTouch] = useState(false);
  const [copied, setCopied] = useState(false);
  const [remember, setRemember] = useState(true);
  const [note, setNote] = useState('');
  // A shop pressed "use an authenticator app" on the email step: the QR code follows the email code.
  const [wantApp, setWantApp] = useState(false);
  useEffect(() => setTouch(window.matchMedia('(pointer: coarse)').matches), []);

  // Authenticator app: the registered factor, or a new registration (QR code).
  async function startApp(partner) {
    setState({ loading: true });
    setError('');
    const supabase = createClient();
    const { data } = await supabase.auth.mfa.listFactors();
    const verified = (data?.totp || []).find((f) => f.status === 'verified');
    if (verified) return setState({ mode: 'app', partner, factorId: verified.id, enrolled: true });
    // Remove half-finished registrations, then start a new one.
    for (const f of data?.all || []) {
      if (f.factor_type === 'totp' && f.status !== 'verified') await supabase.auth.mfa.unenroll({ factorId: f.id });
    }
    const { data: en, error: enErr } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: t.appName });
    if (enErr) return setState({ failed: true });
    setState({ mode: 'app', partner, factorId: en.id, enrolled: false, qr: en.totp.qr_code, secret: en.totp.secret, uri: en.totp.uri });
  }

  function emailNote(sent, email) {
    return sent === 'sent' ? t.emailSent(email) : sent === 'wait' ? t.emailWait(email) : '';
  }

  // 10 wrong codes in 24 hours stop the email code (audit findings 4 and 6, 2026-12-16).
  function sendError(sent) {
    if (sent === 'failed') setError(t.emailFailed);
    if (sent === 'blocked') setError(t.emailBlocked);
  }

  useEffect(() => {
    (async () => {
      const r = await beginSecondStep();
      if (r.state === 'signedOut') return router.replace('/login');
      if (r.state === 'done') return finish();
      if (r.state === 'app' && r.factorId) return setState({ mode: 'app', partner: true, factorId: r.factorId, enrolled: true });
      if (r.state === 'email') {
        setState({ mode: 'email', email: r.email });
        setNote(emailNote(r.sent, r.email));
        sendError(r.sent);
        return;
      }
      await startApp(Boolean(r.partner));
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);

  async function onResend() {
    setError('');
    const r = await resendLoginCode();
    setNote(emailNote(r.sent, state.email));
    sendError(r.sent);
  }

  async function onSubmit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    if (state.mode === 'email') {
      const r = await verifyLoginCode(code, remember);
      if (r.error) {
        setBusy(false);
        if (r.error === 'signedOut') return router.replace('/login');
        return setError(r.error === 'wrong' ? t.emailWrong : r.error === 'setup' ? t.setup : r.error === 'failed' ? t.failed : r.error === 'blocked' ? t.emailBlocked : t.emailExpired);
      }
      if (wantApp) {
        setBusy(false);
        setCode('');
        return startApp(true);
      }
      return finish();
    }
    const supabase = createClient();
    const { error: err } = await supabase.auth.mfa.challengeAndVerify({ factorId: state.factorId, code: code.trim() });
    if (err) {
      setBusy(false);
      return setError(t.wrong);
    }
    if (state.partner) {
      // The device was already remembered with the email code when the app was registered right after it.
      const r = await confirmAppStep(remember && !wantApp);
      if (r.error) {
        setBusy(false);
        return setError(r.error === 'setup' ? t.setup : t.failed);
      }
    }
    return finish();
  }

  async function finish() {
    const supabase = createClient();
    // Language: the one shown on this device's login screen is saved to the profile;
    // on a new device (no choice yet) the profile's language is used.
    try {
      const chosen = readLangCookie();
      if (chosen) {
        await supabase.rpc('set_my_lang', { p_lang: chosen });
      } else {
        const { data: c } = await supabase.auth.getClaims();
        const { data: p } = await supabase.from('profiles').select('preferred_lang').eq('id', c?.claims?.sub).single();
        if (p?.preferred_lang) rememberLang(p.preferred_lang);
      }
    } catch {
      // Language is a convenience; never block sign-in on it.
    }
    const next = params.get('next');
    // Full load so the pages render in the remembered language.
    window.location.assign(safeNext(next) || '/portal');
  }

  if (state.loading) return <p>{t.loading}</p>;
  // Signing out first: /login sends a signed-in visitor straight back to this page (audit L2, 2026-12-13)
  const back = (
    <form action="/auth/signout" method="post" className="form" style={{ marginTop: 'var(--space-lg)' }}>
      <button className="btn btn-line" type="submit">{t.back}</button>
    </form>
  );
  if (state.failed) {
    return (
      <>
        <p className="alert">{t.failed}</p>
        {back}
      </>
    );
  }

  const isEmail = state.mode === 'email';
  // "Remember this device" for shops only, ticked by default (owner, 2026-12-13).
  const rememberBox = (isEmail || state.partner) && (
    <label className="check">
      <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
      <span>{t.remember}</span>
    </label>
  );

  return (
    <div className="card">
      <h1 style={{ marginTop: 0, fontSize: 24 }}>{t.title}</h1>
      {isEmail && note && <p>{note}</p>}
      {isEmail && wantApp && <p>{t.appAfterEmail}</p>}
      {!isEmail && !state.enrolled && (
        <>
          {touch && state.uri && (
            <p>
              {t.sameDevice}
              <br />
              <a className="btn btn-outline-navy" href={state.uri} style={{ marginTop: 6 }}>
                {t.openApp}
              </a>
            </p>
          )}
          <p>{t.scan}</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={state.qr} alt={t.qrAlt} width={200} height={200} style={{ background: '#fff', padding: 'var(--space-md)', borderRadius: 'var(--radius-md)' }} />
          <p className="small muted">
            {t.manual}
            <br />
            <code style={{ wordBreak: 'break-all' }}>{state.secret}</code>
            <br />
            <button
              type="button"
              className="btn btn-line"
              style={{ marginTop: 6 }}
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(state.secret);
                  setCopied(true);
                } catch {
                  setCopied(false);
                }
              }}
            >
              {copied ? `✓ ${t.copied}` : t.copyKey}
            </button>
          </p>
        </>
      )}
      <form onSubmit={onSubmit} className="form">
        <label htmlFor="code">{isEmail ? t.emailCode : t.code}</label>
        <input id="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={(e) => setCode(e.target.value)} />
        {rememberBox}
        {error && (
          <p className="alert" role="alert">
            {error}
          </p>
        )}
        <button className="btn btn-primary" type="submit" disabled={busy}>
          {isEmail || state.enrolled ? t.verify : t.enrollVerify}
        </button>
        {isEmail && (
          <button className="btn btn-line" type="button" onClick={onResend}>
            {t.resend}
          </button>
        )}
      </form>
      {isEmail && (
        <>
          <p className="small muted">
            {t.emailLost[0]}
            <a className="nowrap" href={`tel:${login.tel.replace(/[^+0-9]/g, '')}`}>{login.tel}</a>
            {t.emailLost[1]}
          </p>
          <p className="small">
            <button className="btn btn-line" type="button" onClick={() => setWantApp(true)} disabled={wantApp}>
              {t.useApp}
            </button>
          </p>
        </>
      )}
      {/* A shop that opened the app registration can go back to the email code until the app is registered */}
      {!isEmail && state.partner && !state.enrolled && (
        <p className="small">
          <button
            className="btn btn-line"
            type="button"
            onClick={async () => {
              setError('');
              setCode('');
              const r = await beginSecondStep();
              // Email code already entered: the app registration is skipped.
              if (r.state === 'done') return finish();
              if (r.state !== 'email') return router.replace('/login');
              setState({ mode: 'email', email: r.email });
              setNote(emailNote(r.sent, r.email));
              sendError(r.sent);
            }}
          >
            {t.useEmail}
          </button>
        </p>
      )}
      {!isEmail && state.enrolled && (
        <p className="small muted">
          {t.lost[0]}
          <a className="nowrap" href={`tel:${login.tel.replace(/[^+0-9]/g, '')}`}>{login.tel}</a>
          {t.lost[1]}
        </p>
      )}
      {back}
    </div>
  );
}

export default function MfaPage() {
  return (
    <Suspense>
      <Mfa />
    </Suspense>
  );
}
