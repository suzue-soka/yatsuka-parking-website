import TermsView from '@/components/views/TermsView';
import { PARTNER_TERMS } from '@/lib/content/partner-terms';
import { programText } from '@/lib/content/program';

// 提携店舗利用契約約款, Japanese only: the Japanese text is the official one (Art. 3-4). The English and
// Chinese pages show the same Japanese text under one line saying so.
export default function PartnerTermsView({ lang = 'ja' }) {
  const langNote = lang === 'ja' ? null : programText(lang).termsJaOnly;
  return <TermsView terms={PARTNER_TERMS} notice={null} langNote={langNote} />;
}
