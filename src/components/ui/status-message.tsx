import type { ReactNode } from "react";
import { Icon } from "@/components/onboarding/visuals";
import type { UserMessage } from "@/lib/client/user-messages";

const tones = {
  error: { icon: "alert", box: "border-error-border bg-error-surface text-error-text" },
  success: { icon: "check", box: "border-forest bg-mint text-deep" },
  progress: { icon: "progress", box: "border-forest/60 bg-sage text-deep" },
} as const;

// Las dos regiones vivas existen siempre: los lectores de pantalla solo anuncian
// cambios dentro de regiones ya presentes. Los errores van a la alerta y el resto al estado.
export function StatusMessage({ message, children, className = "" }: { message: UserMessage | null; children?: ReactNode; className?: string }) {
  const tone = message ? tones[message.tone] : null;
  const content = message && tone && (
    <div className={`flex flex-wrap items-start gap-x-3 gap-y-2 rounded-lg border px-3 py-2 text-sm leading-6 ${tone.box}`}>
      <Icon name={tone.icon} className={`mt-0.5 size-5! ${message.tone === "progress" ? "animate-spin motion-reduce:animate-none" : ""}`} />
      <p className="min-w-0 flex-1 basis-48 break-words">{message.text}</p>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
  return <div className={className}>
    <div role="status" aria-live="polite">{message?.tone !== "error" ? content : null}</div>
    <div role="alert">{message?.tone === "error" ? content : null}</div>
  </div>;
}
