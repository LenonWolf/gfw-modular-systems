"use client";
import { useState } from "react";
import { signOut } from "next-auth/react";
import Image from "next/image";
export function LogoutButton({ inverse = false }: { inverse?: boolean }) {
  const [pending, setPending] = useState(false), [error, setError] = useState("");
  async function logout() {
    if (pending) return;
    setPending(true); setError("");
    try { await signOut({ redirect: false }); window.location.replace("/iniciar-sesion"); }
    catch { setPending(false); setError("No se pudo cerrar la sesión. Inténtalo de nuevo."); }
  }
  const buttonClass = inverse
    ? "inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-mint px-4 py-2 text-sm font-medium text-mint transition-colors hover:bg-mint hover:text-deep focus-visible:outline-mint! disabled:cursor-wait disabled:border-dashed disabled:hover:bg-transparent disabled:hover:text-mint motion-reduce:transition-none"
    : "button";
  return <div><button type="button" className={buttonClass} disabled={pending} onClick={logout}>{pending ? "Cerrando sesión…" : "Cerrar sesión"}</button>{error && <p role="alert" className={`mt-3 text-sm ${inverse ? "text-mint" : "text-deep"}`}>{error}</p>}</div>;
}
export function CompanyLogo({ name, available }: { name: string; available: boolean }) {
  const [failed, setFailed] = useState(false);
  if (!available || failed) return <span aria-label={`Identidad de ${name}`} className="grid size-20 place-items-center rounded-xl bg-deep text-2xl text-mint">{Array.from(name).slice(0, 2).join("").toUpperCase()}</span>;
  return <Image unoptimized src="/api/empresa/logo" alt={`Logo de ${name}`} width={80} height={80} className="size-20 rounded-lg object-contain" onError={() => setFailed(true)} />;
}
