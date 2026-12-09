import ResubmitView from '@/components/views/ResubmitView';
import { programText } from '@/lib/content/program';

export const dynamic = 'force-dynamic';
// A personal link (owner, 2026-12-09): never indexed
export const metadata = { title: programText('zh').resub.title, robots: { index: false, follow: false } };

export default async function Page({ params }) {
  const { token } = await params;
  return <ResubmitView lang="zh" token={token} />;
}
