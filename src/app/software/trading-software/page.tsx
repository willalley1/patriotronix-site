import { ServicePage } from "@/components/ServicePage";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata("tradingSoftware");

export default function TradingSoftwarePage() {
  return <ServicePage service="tradingSoftware" />;
}
