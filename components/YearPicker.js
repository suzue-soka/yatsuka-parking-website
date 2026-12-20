import Link from 'next/link';

// One year of invoices and payments at a time, newest first (owner, 2026-12-21): the lists grow every month.
const TEXT = {
  ja: { label: '表示する年', year: (y) => `${y}年` },
  en: { label: 'Year shown', year: (y) => `${y}` },
  zh: { label: '显示年份', year: (y) => `${y}年` },
};

/** Years from the oldest record up to this year, newest first. */
export function yearsFrom(dates, thisYear) {
  const ys = (dates || []).map((d) => (d ? Number(String(d).slice(0, 4)) : null)).filter(Boolean);
  const first = Math.min(thisYear, ...ys);
  return Array.from({ length: thisYear - first + 1 }, (_, i) => thisYear - i);
}

/** The year in ?year= when it is one of `years`, else this year. */
export function pickYear(value, years, thisYear) {
  return years.includes(Number(value)) ? Number(value) : thisYear;
}

export default function YearPicker({ years, year, href, lang }) {
  if (years.length < 2) return null;
  const L = TEXT[lang] || TEXT.ja;
  return (
    <div className="pd-seg pd-years" role="group" aria-label={L.label}>
      {years.map((y) => (
        <Link key={y} href={href(y)} className={y === year ? 'is-on' : undefined} aria-current={y === year ? 'page' : undefined}>
          {L.year(y)}
        </Link>
      ))}
    </div>
  );
}
