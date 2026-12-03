// 鈴江's bank accounts for invoices (owner, 2026-12-03: these two only). The admin picks one on each
// driver (DR) or general (GN) invoice; the PDF prints the chosen one.
export const BANKS = [
  { key: 'resona', label: '埼玉りそな銀行 草加支店 普通 1534126 カ）スズエ' },
  { key: 'yucho', label: 'ゆうちょ銀行 〇三八支店 普通 5653787 カ）スズエ' },
];

export function bankLabel(key) {
  return (BANKS.find((b) => b.key === key) || BANKS[0]).label;
}
