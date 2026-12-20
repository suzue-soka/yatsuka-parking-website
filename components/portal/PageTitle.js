// Page heading inside the partner portal frame (owner, 2026-12-10). The frame draws the menu, bell and account.
// help: a long explanation, shown behind a (?) button next to the title (owner, 2026-12-21).
import HelpTitle from '@/components/HelpTitle';

export default function PageTitle({ title, help }) {
  if (help) return <HelpTitle as="h1" className="pd-page-title" help={help}>{title}</HelpTitle>;
  return <h1 className="pd-page-title">{title}</h1>;
}
