import type { PanelArea, PanelMap } from "@/components/panel/panel-data";
import { api } from "./http";

export type PanelRecursos = { maps: PanelMap[]; areas: PanelArea[] };

export function fetchPanelRecursos(signal?: AbortSignal) {
  return signal ? api<PanelRecursos>("/api/panel/recursos", { signal }) : api<PanelRecursos>("/api/panel/recursos");
}
