import { ScanBarcode } from "lucide-react";
import { Button } from "@/components/ui/button";

export function BoutonScanner({ scanner }: { scanner: () => void }) {
  return (
    <Button variant="outline" onClick={scanner}>
      <ScanBarcode aria-hidden="true" className="size-5" />
      Scanner un produit
    </Button>
  );
}
