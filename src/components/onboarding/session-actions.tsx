"use client";
import { useState } from "react";
import { signOut } from "next-auth/react";
import Image from "next/image";
export function LogoutButton() {
  const [pending, setPending] = useState(false), [error, setError] = useState("");
  async function logout() {
    if (pending) return;
    setPending(true); setError("");
    try { await signOut({ redirect: false }); window.location.replace("/log-in"); }
    catch { setPending(false); setError("No se pudo cerrar la sesión. Inténtalo de nuevo."); }
  }
  return <div><button type="button" className="button" disabled={pending} onClick={logout}>{pending ? "Cerrando sesión…" : "Cerrar sesión"}</button>{error && <p role="alert" className="mt-3 text-sm text-deep">{error}</p>}</div>;
}
export function CompanyLogo({ name, available }: { name: string; available: boolean }) {
  const [failed, setFailed] = useState(false);
  if (!available || failed) return <span aria-label={`Identidad de ${name}`} className="grid size-20 place-items-center rounded-xl bg-deep text-2xl text-mint">{Array.from(name).slice(0, 2).join("").toUpperCase()}</span>;
  return <Image unoptimized src="/api/empresa/logo" alt={`Logo de ${name}`} width={80} height={80} className="size-20 rounded-lg object-contain" onError={() => setFailed(true)} />;
}
