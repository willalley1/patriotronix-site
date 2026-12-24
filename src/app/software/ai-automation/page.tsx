import { ServicePage } from "@/components/ServicePage";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata("aiAutomation");

export default function AiAutomationPage() {
  return <ServicePage service="aiAutomation" />;
}
