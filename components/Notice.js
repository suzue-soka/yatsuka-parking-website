import { plainError } from '@/lib/content/admin-ask';

// Result message after an admin or portal form (?ok= / ?warn= / ?err=).
// With `lang`, the message is a plain sentence instead of the database's text; `detail` adds that text (admin).
export default function Notice({ sp, o, extra = {}, lang, detail = true }) {
  if (sp?.ok) return <p className="ok">{extra[sp.ok] || o.saved}</p>;
  if (sp?.warn) return <p className="alert" role="alert">{(extra[sp.wk] || extra.warnPrefix || o.error) + sp.warn}</p>;
  if (sp?.err) return <p className="alert is-error" role="alert">{lang ? plainError(lang, sp.err, detail) : o.error + sp.err}</p>;
  return null;
}

// What happened to the automatic email for Amano (?amano=sent | unset | failed).
export function AmanoNotice({ sp, A }) {
  if (sp?.amano === 'sent') return <p className="ok">{A.amanoSent}</p>;
  if (sp?.amano === 'unset') return <p className="alert" role="alert">{A.amanoUnset}</p>;
  if (sp?.amano === 'failed') return <p className="alert is-error" role="alert">{A.amanoFailed + (sp.amanoErr || '')}</p>;
  return null;
}
