import PartnerTermsView from '@/components/views/PartnerTermsView';
import { programText } from '@/lib/content/program';
import { alternates } from '@/lib/i18n';

export const metadata = {
  title: programText('ja').termsTitle,
  description: '谷塚駅東口共同駐車場の提携店舗制度の利用条件を定める約款です。2027年2月2日施行。',
  alternates: alternates('ja', '/partners/terms'),
};

export default function Page() {
  return <PartnerTermsView lang="ja" />;
}
