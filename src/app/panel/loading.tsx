import { RouteState } from "@/components/ui/route-state";

export default function PanelLoading() {
  return <RouteState kind="loading" title="Cargando tu panel" description="Estamos reuniendo los mapas y la información de tu empresa." />;
}
