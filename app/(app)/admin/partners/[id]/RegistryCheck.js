import SubmitButton from '@/components/SubmitButton';
import { NTA_CREDIT } from '@/lib/nta';
import { jstDateTime } from '@/lib/dates';
import { recheckRegistry } from '../../actions';

// What the National Tax Agency's public data says about the applicant, beside 承認 (owner, 2026-12-07).
// The check (partner_registry.registry_check, admin only) is written at submit (lib/actions/apply.js) and by 再確認 (recheckRegistry).
// An address that differs is a neutral note, not an error: a shop is often not at its registered office (Jose 2026-12-22).
function Mark({ v, R, address = false }) {
  if (!v) return null;
  if (v === 'match') return <div className="small reg-ok">{R.match}</div>;
  if (address) return <div className="small muted">{R.addressDiffers}</div>;
  return <div className="small reg-bad">{R.mismatch}</div>;
}

function Official({ o, c, R }) {
  const isInvoice = c.source === 'invoice';
  return (
    <table className="kv reg-table">
      <tbody>
        <tr>
          <th scope="row">{isInvoice ? R.invoice : R.houjin}</th>
          <td className="nowrap">{o.number}</td>
        </tr>
        {isInvoice && (
          <tr>
            <th scope="row">{R.kind}</th>
            <td>{o.kind === 'individual' ? R.individual : R.corporation}</td>
          </tr>
        )}
        <tr>
          <th scope="row">{R.name}</th>
          <td>
            {o.name}
            {isInvoice && o.tradeName ? `（${R.tradeName}：${o.tradeName}）` : ''}
            <Mark v={c.nameMatch ?? o.nameMatch} R={R} />
          </td>
        </tr>
        <tr>
          <th scope="row">{R.address}</th>
          <td>
            {o.address || <span className="muted">{R.noAddress}</span>}
            <Mark v={c.addressMatch ?? o.addressMatch} R={R} address />
          </td>
        </tr>
      </tbody>
    </table>
  );
}

export default function RegistryCheck({ p, check: c, R }) {
  const o = c?.official;
  return (
    <div className="reg-check">
      <h3>{R.title}</h3>
      {!c && <p className="small muted">{R.none}</p>}
      {c?.status === 'no_id' && <p className="small reg-wait">{R.noId}</p>}
      {c?.status === 'error' && <p className="small reg-bad">{R.error + (c.error || '')}</p>}
      {c?.status === 'no_number' && <p className="small">{R.noNumber}</p>}
      {c?.status === 'not_found' && <p className="small reg-bad">{c.source === 'name' ? R.notFoundName : R.notFound}</p>}
      {c?.status === 'found' && o && (
        <>
          {o.closeDate && (
            <p className="reg-closed" role="alert">
              {R.closed(o.closeDate, R.causes[o.closeCause] || o.closeCause || '')}
              {o.successor && (
                <>
                  <br />
                  {R.successor}：<span className="nowrap">{o.successor}</span>
                </>
              )}
            </p>
          )}
          {o.endDate && (
            <p className="reg-closed" role="alert">
              {R.ended(o.endDate)}
            </p>
          )}
          <Official o={o} c={c} R={R} />
        </>
      )}
      {c?.status === 'candidates' && (
        <>
          <p className="small">{R.candidates(c.total)}</p>
          {c.candidates.map((x) => (
            <Official key={x.number} o={x} c={{ source: 'houjin' }} R={R} />
          ))}
        </>
      )}
      {c?.at && (
        <p className="small muted" style={{ margin: '6px 0 0' }}>
          {R.at}：{jstDateTime(c.at)}
        </p>
      )}
      <form action={recheckRegistry} className="form reg-recheck">
        <input type="hidden" name="id" value={p.id} />
        <label htmlFor="reg_number" className="small">
          {R.numberLabel}
        </label>
        <div className="reg-recheck-row">
          <input id="reg_number" name="reg_number" defaultValue={p.reg_number || ''} maxLength={20} autoComplete="off" />
          <SubmitButton className="btn btn-line">{R.recheck}</SubmitButton>
        </div>
      </form>
      {/* The NTA public sites, to check an applicant by hand while the application ID is not issued (owner, 2026-12-07) */}
      <p className="small reg-manual">
        {R.manual}
        <a href="https://www.houjin-bangou.nta.go.jp/" target="_blank" rel="noopener noreferrer">
          {R.houjinSite}
        </a>
        {' ・ '}
        <a href="https://www.invoice-kohyo.nta.go.jp/" target="_blank" rel="noopener noreferrer">
          {R.invoiceSite}
        </a>
      </p>
      {/* Wording required by the NTA Web-API terms, Art. 6 */}
      <p className="reg-credit muted">{NTA_CREDIT}</p>
    </div>
  );
}
