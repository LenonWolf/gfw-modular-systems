"use client";

import { LocalAreaInfoClient } from "./local-area-client";
import { SavedAreaInfoClient } from "./saved-area-client";

export function AreaInfoClient({
  areaId,
  mapId,
}: {
  areaId: string;
  mapId?: string;
}) {
  return mapId ? (
    <SavedAreaInfoClient
      key={`${mapId}/${areaId}`}
      areaId={areaId}
      mapId={mapId}
    />
  ) : (
    <LocalAreaInfoClient areaId={areaId} />
  );
}