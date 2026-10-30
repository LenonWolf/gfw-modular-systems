"use client";

import dynamic from "next/dynamic";

const Mapa = dynamic(() => import("./Mapa"), {
  ssr: false,
  loading: () => <div>Cargando mapa…</div>,
});

export default function MapaClient() {
  return <Mapa />;
}
