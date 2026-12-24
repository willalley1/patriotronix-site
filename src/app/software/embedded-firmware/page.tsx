import { ServicePage } from "@/components/ServicePage";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata("embeddedFirmware");

export default function EmbeddedFirmwarePage() {
  return <ServicePage service="embeddedFirmware" />;
}
