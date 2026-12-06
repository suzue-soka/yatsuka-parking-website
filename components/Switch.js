// An on/off setting shown as two segments (yes / no) instead of a check box (owner, 2026-12-06).
// It is still a check box for the form: `name` is sent only when it is on.
export default function Switch({ name, defaultChecked, onChange, yes, no, children }) {
  return (
    <label className="switch-row">
      <span className="switch">
        <input type="checkbox" name={name} defaultChecked={defaultChecked} onChange={onChange} />
        <span className="switch-seg switch-yes">{yes}</span>
        <span className="switch-seg switch-no">{no}</span>
      </span>
      <span className="switch-text">{children}</span>
    </label>
  );
}
