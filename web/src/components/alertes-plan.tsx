export function AlertesPlan({ alertes }: { alertes: string[] }) {
  return alertes.map((alerte) => (
    <p key={alerte} className="border-l-3 border-depasse pl-3 text-[15px] text-depasse-texte">
      {alerte}
    </p>
  ));
}
