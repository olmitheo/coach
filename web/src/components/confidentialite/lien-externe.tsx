import type { ReactNode } from "react";

export function LienExterne({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center font-medium underline underline-offset-4">
      {children}
    </a>
  );
}
