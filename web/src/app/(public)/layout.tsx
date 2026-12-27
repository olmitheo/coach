import type { ReactNode } from "react";
import { Cadre } from "@/components/cadre";

export default function MiseEnPagePublique({ children }: { children: ReactNode }) {
  return <Cadre>{children}</Cadre>;
}
