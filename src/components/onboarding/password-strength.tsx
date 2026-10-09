import { passwordRequirements, length } from "@/lib/validation/onboarding";

export function PasswordStrength({ value }: { value: string }) {
  const requirements = passwordRequirements(value);
  const complete = requirements.filter((rule) => rule.met).length;
  const score = !value ? 0 : length(value) < 15 || length(value) > 128 ? 1 : complete;
  const label = !value ? "Escribe tu contraseña" : length(value) > 128 ? "Demasiado larga" : ["Débil", "Débil", "Media", "Buena", "Fuerte"][score];
  return <div id="password-strength" className="mb-4 -mt-1 rounded border border-deep/20 bg-mint/15 p-3">
    <div className="mb-2 flex items-center justify-between gap-3 text-[11px]">
      <span>Fortaleza de la contraseña</span><strong aria-live="polite">{label}</strong>
    </div>
    <div role="meter" aria-label="Fortaleza de la contraseña" aria-valuemin={0} aria-valuemax={4} aria-valuenow={score} aria-valuetext={`${label}. ${complete} de 4 requisitos cumplidos.`} className="mb-3 flex gap-1.5">
      {[1, 2, 3, 4].map((segment) => <span key={segment} className={`h-1.5 flex-1 rounded-full transition-colors motion-reduce:transition-none ${segment <= score ? "bg-deep" : "bg-deep/15"}`} />)}
    </div>
    <ul className="grid grid-cols-1 gap-x-3 gap-y-1.5 text-[10px] min-[420px]:grid-cols-2">
      {requirements.map((rule) => <li key={rule.label} className="flex items-center gap-1.5 text-deep">
        <span aria-hidden="true" className={`flex size-3.5 shrink-0 items-center justify-center rounded-full border border-deep text-[9px] ${rule.met ? "bg-deep text-mint" : ""}`}>{rule.met ? "✓" : ""}</span>
        <span className="sr-only">{rule.met ? "Cumplido:" : "Pendiente:"} </span>{rule.label}
      </li>)}
    </ul>
  </div>;
}
