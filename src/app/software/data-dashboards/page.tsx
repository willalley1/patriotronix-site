import { ServicePage } from "@/components/ServicePage";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata("dataDashboards");

export default function DataDashboardsPage() {
  return <ServicePage service="dataDashboards" />;
}
