import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import { FournisseurPwa } from "@/components/fournisseur-pwa";
import { ScriptTheme } from "@/components/script-theme";
import { THEME_PAR_DEFAUT } from "@/lib/themes";
import "./globals.css";

const archivo = Archivo({ variable: "--font-archivo", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Coach test", template: "%s · Coach test" },
  description: "Repas, sport et suivi.",
  applicationName: "Coach test",
  appleWebApp: { capable: true, title: "Coach test", statusBarStyle: "default" },
  icons: { icon: "/icons/icon-192.png", apple: "/apple-touch-icon.png" },
  formatDetection: { telephone: false },
  robots: { index: false, follow: false },
};

// La couleur de la barre du navigateur dépend du thème : voir ScriptTheme
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="fr"
      data-theme={THEME_PAR_DEFAUT}
      className={archivo.variable}
      suppressHydrationWarning // ScriptTheme change data-theme avant React
    >
      <head>
        <ScriptTheme />
      </head>
      <body>
        <FournisseurPwa>{children}</FournisseurPwa>
      </body>
    </html>
  );
}
