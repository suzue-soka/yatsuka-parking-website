'use client';

import SubmitButton from '@/components/SubmitButton';
import MachineFields from '@/components/MachineFields';

/**
 * Request for extra QR discount ticket machines (1–5, each with 1–2 discount values). After the admin approves it,
 * the details go to Amano and the shop orders from Amano directly, so no price is shown here (owner, 2026-11-30). `labels` holds plain strings only (passed from a server page).
 */
export default function MachineOrderForm({ action, defaults = [], labels }) {
  return (
    <form action={action} className="form">
      <MachineFields labels={labels} defaults={defaults} />
      <SubmitButton className="btn btn-primary" confirm={labels.confirm}>
        {labels.submit}
      </SubmitButton>
    </form>
  );
}
