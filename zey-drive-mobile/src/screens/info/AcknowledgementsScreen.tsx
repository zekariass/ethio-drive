import { SourcesCard } from "@/components/common/SourcesCard";
import { LegalDocument } from "./LegalDocument";

export function AcknowledgementsScreen() {
  return <LegalDocument doc="acknowledgements" footer={<SourcesCard />} />;
}
