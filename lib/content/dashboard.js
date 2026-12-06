// Words used only by the graphics and the yes/no switch of the admin and portal pages (owner, 2026-12-06).
const ja = {
  spaces: (n) => `全${n}台の内訳`,
  cap: (n) => `上限${n}台`,
  monthlyActive: '有効な月極契約',
  timesOwn: 'カーシェア・鈴江の車',
  dayOpen: '明細を開く',
  yes: 'はい',
  no: 'いいえ',
};
const en = {
  spaces: (n) => `All ${n} spaces`,
  cap: (n) => `Maximum ${n}`,
  monthlyActive: 'Active monthly contracts',
  timesOwn: 'Car share and Suzue cars',
  dayOpen: 'Show tickets',
  yes: 'Yes',
  no: 'No',
};
const zh = {
  spaces: (n) => `全部${n}个车位`,
  cap: (n) => `上限${n}辆`,
  monthlyActive: '有效月租合同',
  timesOwn: '共享汽车・铃江的车',
  dayOpen: '显示明细',
  yes: '是',
  no: '否',
};
export function dashText(lang) {
  return { ja, en, zh }[lang] || ja;
}
