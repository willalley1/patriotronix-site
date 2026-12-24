import { ServicePage } from "@/components/ServicePage";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata("developerTools");

export default function DeveloperToolsPage() {
  return <ServicePage service="developerTools" />;
}
