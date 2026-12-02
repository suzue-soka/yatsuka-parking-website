import TermsView from '@/components/views/TermsView';
import { TERMS } from '@/lib/content/terms';

export const metadata = {
  title: TERMS.title,
  description: `${TERMS.facility}（時間貸し）の${TERMS.title}です。${TERMS.effective}。`,
  alternates: { canonical: '/terms' },
};

export default function Page() {
  return <TermsView />;
}
