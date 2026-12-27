import { CODE_THEME } from "@/lib/code-theme";

export function ScriptTheme() {
  return <script dangerouslySetInnerHTML={{ __html: CODE_THEME }} />;
}
