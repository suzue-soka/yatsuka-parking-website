import HomeView from '@/components/views/HomeView';
import { alternates } from '@/lib/i18n';

// Partner logo box: re-read every 5 minutes; portal and admin logo actions refresh it at once (2026-12-04).
export const revalidate = 300;

export const metadata = { alternates: alternates('ja', '/') };

export default function Page() {
  return <HomeView lang="ja" />;
}
