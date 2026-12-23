'use client';

import PasswordInput from '@/components/PasswordInput';
import { tooShort, passwordErrorText } from '@/lib/password-rules';

import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useLang } from '@/components/LangProvider';
import { onbText } from '@/lib/content/onboarding';
import { appText } from '@/lib/content/app';
import { plainError } from '@/lib/content/admin-ask';
import { emailChangeSendCode, emailChangeConfirm, forgetMyDevices } from '@/lib/actions/login';

// Change login email or password (signed-in user, two-step verified).
// Email change needs a code sent to the current login email; both changes make remembered devices ask for the
// code again (owner, 2026-12-13).
export default function AccountForms({ email }) {
  const lang = useLang();
  const A = onbText(lang).account;
  const P = appText(lang).password;
  const [msg, setMsg] = useState({});
  const [busy, setBusy] = useState(false);
  // Email change: null = enter the new address; { to } = code sent to the current address, enter it.
  const [emailStep, setEmailStep] = useState(null);
  // Password change after a login older than 24 hours: Supabase sends a code to the login email first
  // (security audit finding 27, 2026-12-16). true = the code was sent, enter it.
  const [pwCode, setPwCode] = useState(false);

  async function changeEmail(e) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const next = String(fd.get('email') || '').trim();
    setBusy(true);
    if (!emailStep) {
      const r = await emailChangeSendCode();
      setBusy(false);
      if (r.sent === 'failed') return setMsg({ email: { err: A.codeFailed } });
      if (r.sent === 'blocked') return setMsg({ email: { err: A.codeBlocked } });
      setEmailStep({ to: next });
      return setMsg({ email: { ok: r.sent === 'wait' ? A.codeWait : A.codeSent } });
    }
    const r = await emailChangeConfirm(emailStep.to, String(fd.get('code') || ''));
    setBusy(false);
    if (r.ok) {
      setEmailStep(null);
      return setMsg({ email: { ok: A.emailSent } });
    }
    if (r.error === 'update') {
      setEmailStep(null);
      return setMsg({ email: { err: plainError(lang, r.detail, false) } });
    }
    if (r.error === 'wrong') return setMsg({ email: { err: A.codeWrong } });
    if (r.error === 'blocked') {
      setEmailStep(null);
      return setMsg({ email: { err: A.codeBlocked } });
    }
    setEmailStep(null);
    setMsg({ email: { err: A.codeExpired } });
  }

  async function changePassword(e) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const pw = String(fd.get('pw'));
    if (tooShort(pw)) return setMsg({ pw: { err: P.tooShort } });
    if (pw !== fd.get('pw2')) return setMsg({ pw: { err: P.mismatch } });
    setBusy(true);
    const supabase = createClient();
    const nonce = pwCode ? String(fd.get('pw_code') || '').trim() : undefined;
    const { error } = await supabase.auth.updateUser(nonce ? { password: pw, nonce } : { password: pw });
    if (error?.code === 'reauthentication_needed') {
      const { error: rErr } = await supabase.auth.reauthenticate();
      setBusy(false);
      if (rErr) return setMsg({ pw: { err: plainError(lang, rErr.code || rErr.message, false) } });
      setPwCode(true);
      return setMsg({ pw: { ok: A.pwCodeSent } });
    }
    setBusy(false);
    if (error?.code === 'reauthentication_not_valid') return setMsg({ pw: { err: A.codeWrong } });
    if (!error) {
      form.reset();
      setPwCode(false);
      await forgetMyDevices().catch(() => {});
    }
    setMsg({ pw: error ? { err: passwordErrorText(P, error) } : { ok: A.pwDone } });
  }

  const Msg = ({ m }) => (m ? <p className={m.ok ? 'ok' : 'alert is-error'} role={m.err ? 'alert' : 'status'}>{m.ok || m.err}</p> : null);

  return (
    <div className="grid" style={{ alignItems: 'start' }}>
      <form className="card form" onSubmit={changeEmail}>
        <h2 style={{ marginTop: 0 }}>{A.changeEmail}</h2>
        <p className="small muted" style={{ margin: 0 }}>
          {A.email}：{email}
        </p>
        <label htmlFor="new-email">{A.newEmail}</label>
        <input id="new-email" name="email" type="email" required autoComplete="email" readOnly={Boolean(emailStep)} />
        {emailStep && (
          <>
            <label htmlFor="email-code">{A.codeLabel}</label>
            <input id="email-code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required />
          </>
        )}
        <Msg m={msg.email} />
        <button className="btn btn-line" type="submit" disabled={busy}>
          {emailStep ? A.changeEmail : A.sendCode}
        </button>
      </form>
      <form className="card form" onSubmit={changePassword}>
        <h2 style={{ marginTop: 0 }}>{A.changePw}</h2>
        <label htmlFor="pw">{A.newPw}</label>
        <PasswordInput id="pw" name="pw" required autoComplete="new-password" />
        <label htmlFor="pw2">{A.newPw2}</label>
        <PasswordInput id="pw2" name="pw2" required autoComplete="new-password" />
        {pwCode && (
          <>
            <label htmlFor="pw-code">{A.pwCodeLabel}</label>
            {/* Supabase's own reauthentication code: its length is the project's email OTP length (8 on 2026-12-16) */}
            <input id="pw-code" name="pw_code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6,10}" maxLength={10} required />
          </>
        )}
        <Msg m={msg.pw} />
        <button className="btn btn-primary" type="submit" disabled={busy}>
          {A.changePw}
        </button>
      </form>
    </div>
  );
}
