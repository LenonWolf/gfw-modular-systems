import { expect, it } from "vitest";
import { demoResources, eventDate, filterEvents, filterModules, resourceCounts } from "@/components/panel/panel-data";

it("keeps fixture links coherent and dates explicitly in UTC", () => {
  const { maps, areas, modules, events } = demoResources;
  for (const area of areas) expect(maps.some((map) => map.id === area.mapId)).toBe(true);
  for (const item of modules) expect(areas.some((area) => area.id === item.areaId)).toBe(true);
  for (const event of events) {
    expect(event.timestamp.endsWith("Z")).toBe(true);
    expect(eventDate(event.timestamp)).toContain("UTC");
  }
  expect(resourceCounts(demoResources)).toEqual([2, 6, 5]);
  expect(resourceCounts({ maps: [], areas: [], modules: [], events: [] })).toEqual([0, 0, 0]);
});
it("combines module and event filters, trims queries and handles empty results", () => {
  expect(filterModules(demoResources.modules, "  GUÍA  ", "Borrador").map((item) => item.id)).toEqual(["demo-guide"]);
  expect(filterModules(demoResources.modules, "GUÍA", "Publicado")).toEqual([]);
  expect(filterEvents(demoResources.events, "CENTRAL", "Consulta")).toHaveLength(1);
  expect(filterEvents(demoResources.events, "CENTRAL", "Creación")).toEqual([]);
});
