"use client";

import type { ComponentProps } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";

export function BoutonEnvoi({
  children,
  attente = "Un instant…",
  ...reste
}: ComponentProps<typeof Button> & { attente?: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending} {...reste}>
      {pending ? attente : children}
    </Button>
  );
}
