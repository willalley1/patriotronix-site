import { ServicePage } from "@/components/ServicePage";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata("customSoftware");

export default function CustomSoftwarePage() {
  return <ServicePage service="customSoftware" />;
}
