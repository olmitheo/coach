import { CLE_THEME, THEME_PAR_DEFAUT, THEMES } from "@/lib/themes";

const fonds = Object.fromEntries(
  Object.entries(THEMES).map(([nom, { fond }]) => [nom, fond]),
);

// S'exécute avant le premier affichage, pour éviter un flash blanc
const code = `(function(){
var fonds=${JSON.stringify(fonds)},nom=${JSON.stringify(THEME_PAR_DEFAUT)};
try{var garde=localStorage.getItem(${JSON.stringify(CLE_THEME)});if(Object.hasOwn(fonds,garde))nom=garde}catch(e){}
document.documentElement.dataset.theme=nom;
var meta=document.createElement("meta");meta.name="theme-color";meta.content=fonds[nom];document.head.appendChild(meta);
})()`;

export function ScriptTheme() {
  return <script dangerouslySetInnerHTML={{ __html: code }} />;
}
