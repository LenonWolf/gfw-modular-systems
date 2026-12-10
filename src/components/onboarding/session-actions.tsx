"use client";
import { useState } from "react";
import { signOut } from "next-auth/react";
import Image from "next/image";
import { Button, colors } from "@lenonwolf/scre-design-system";
export function LogoutButton({ inverse = false }: { inverse?: boolean }) {
  const [pending, setPending] = useState(false), [error, setError] = useState("");
  async function logout() {
    if (pending) return;
    setPending(true); setError("");
    try { await signOut({ redirect: false }); window.location.replace("/iniciar-sesion"); }
    catch { setPending(false); setError("No se pudo cerrar la sesión. Inténtalo de nuevo."); }
  }
  // sobre la barra oscura del panel se usa la variante primaria (texto #A4F4CF sobre #315C48, 5.96:1)
  // con borde menta para que el botón se distinga del fondo #113323
  return <div><Button type="button" variant={inverse ? "primary" : "secondary"} loading={pending} onClick={logout}
    className={inverse ? "w-full focus-visible:outline-mint!" : undefined}
    style={inverse ? { width: "100%", border: `1px solid ${colors.primaryText}` } : undefined}>{pending ? "Cerrando sesión…" : "Cerrar sesión"}</Button>{error && <p role="alert" className={`mt-3 text-sm ${inverse ? "text-mint" : "text-deep"}`}>{error}</p>}</div>;
}
export function CompanyLogo({ name, available }: { name: string; available: boolean }) {
  const [failed, setFailed] = useState(false);
  if (!available || failed) return <span aria-label={`Identidad de ${name}`} className="grid size-20 place-items-center rounded-xl bg-deep text-2xl text-mint">{Array.from(name).slice(0, 2).join("").toUpperCase()}</span>;
  return <Image unoptimized src="/api/empresa/logo" alt={`Logo de ${name}`} width={80} height={80} className="size-20 rounded-lg object-contain" onError={() => setFailed(true)} />;
}
