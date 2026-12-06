import PortalNav from '@/components/PortalNav';
import { partnerTabs } from '@/lib/admin-links';

// Sub-navigation of the partner store service (list, validations, invoices, requests, import).
export default function PartnerTabs({ lang }) {
  return (
    <div className="subnav" style={{ marginBottom: 16 }}>
      <PortalNav links={partnerTabs(lang)} />
    </div>
  );
}
