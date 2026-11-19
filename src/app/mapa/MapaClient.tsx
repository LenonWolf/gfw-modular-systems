"use client";

import dynamic from "next/dynamic";
import { RouteState } from "@/components/ui/route-state";

const Mapa = dynamic(() => import("./Mapa"), {
  ssr: false,
  loading: () => <RouteState kind="loading" landmark={false} brand={false} title="Cargando el editor de mapas" description="Estamos preparando las herramientas de dibujo." />,
});

export default function MapaClient() {
  return <Mapa />;
}
