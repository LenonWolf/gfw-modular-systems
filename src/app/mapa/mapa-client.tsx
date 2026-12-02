"use client";

import dynamic from "next/dynamic";
import { RouteState } from "@/components/ui/route-state";

const Mapa = dynamic(() => import("@/components/map/mapa"), {
  ssr: false,
  loading: () => <RouteState kind="loading" landmark={false} brand={false} title="Cargando el editor de mapas" description="Estamos preparando las herramientas de dibujo." />,
});

export default function MapaClient({ owner }: { owner: string }) {
  return <Mapa owner={owner} />;
}