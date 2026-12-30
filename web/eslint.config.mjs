import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Les calculs reçoivent tout ce dont ils ont besoin : ni horloge, ni hasard, ni écran, ni réseau, ni base.
  {
    files: ["src/lib/{calculs,aliments,sport,menus,formes}/**/*.ts"],
    rules: {
      "no-restricted-globals": ["error", "window", "document", "localStorage", "sessionStorage", "navigator", "location", "fetch", "process"],
      "no-restricted-imports": ["error", { patterns: ["react", "react-dom", "next", "next/*", "server-only", "@supabase/*", "@/lib/supabase/*", "@/components/*", "@/app/*"] }],
      "no-restricted-syntax": ["error",
        { selector: "NewExpression[callee.name='Date'][arguments.length=0]", message: "Donne la date du jour en paramètre." },
        { selector: "CallExpression[callee.object.name='Date'][callee.property.name='now']", message: "Donne la date du jour en paramètre." },
        { selector: "CallExpression[callee.object.name='Math'][callee.property.name='random']", message: "Donne le hasard en paramètre." },
        { selector: "JSXElement", message: "Pas d'écran dans les calculs." },
        // Turbopack 16.5.3 : une fonction importée, appelée ici, n'existe plus dans le code construit (« is not defined »)
        { selector: "ForStatement > .update CallExpression", message: "Pas d'appel dans la fin d'un for : cassé une fois construit. Utilise suiteDeJours()." },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "public/scan/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
