'use client';

// "Publish automatically" yes/no switch; saved as soon as it is changed (the value is remembered).
import Switch from '@/components/Switch';

export default function AutoPublishToggle({ action, on, label, yes, no }) {
  return (
    <form action={action}>
      <Switch name="auto" defaultChecked={on} onChange={(e) => e.currentTarget.form.requestSubmit()} yes={yes} no={no}>
        <strong>{label}</strong>
      </Switch>
    </form>
  );
}
