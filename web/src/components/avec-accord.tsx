"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { PAGES_SANS_ACCORD } from "@/lib/accord";

/** Rien ne lit ni n'envoie de données depuis les pages qui servent à donner ou à retirer son accord */
export function AvecAccord({ children }: { children: ReactNode }) {
  return PAGES_SANS_ACCORD.includes(usePathname()) ? null : children;
}
