'use client';

import { fixAddressDash } from '@/lib/address-dash';

// A shop address box: a dash typed between two digits becomes "-" as the shop types (owner, 2026-12-26).
export default function AddressInput({ onInput, ...props }) {
  return (
    <input
      {...props}
      onInput={(e) => {
        fixAddressDash(e);
        onInput?.(e);
      }}
      onCompositionEnd={fixAddressDash}
    />
  );
}
