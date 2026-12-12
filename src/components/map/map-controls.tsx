"use client";

import { Controller } from "react-hook-form";
import { Button, Input } from "@lenonwolf/scre-design-system";
import { conservarFocoAlPulsar } from "@/components/ui/submit-button";
import { MapConfirmDialogs, MapFeedbackAlerts } from "./controls/map-controls-dialogs";
import { MapSizeControls } from "./controls/map-size-controls";
import { useMapControls, type MapControlsProps } from "./controls/use-map-controls";

export default function MapControls(props: MapControlsProps) {
  const ctrl = useMapControls(props);

  return (
    <section aria-label="Guardar y cargar mapas" className="map-controls">
      {/* display: contents mantiene el campo y el botón en la cuadrícula de controles */}
      <form
        className="contents"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          ctrl.saveMap();
        }}
      >
        <Controller
          control={ctrl.nameControl}
          name="nombre"
          render={({ field, fieldState }) => (
            <label>
              Nombre del mapa{" "}
              <Input
                ref={field.ref}
                aria-label="Nombre del mapa"
                maxLength={100}
                disabled={ctrl.disabled}
                value={field.value}
                onBlur={field.onBlur}
                error={fieldState.error?.message}
                onChange={(e) => {
                  field.onChange(e.target.value);
                  ctrl.handleNameChange(e.target.value);
                }}
              />
            </label>
          )}
        />
        <Button
          type="submit"
          onMouseDown={conservarFocoAlPulsar}
          className="map-save"
          disabled={ctrl.disabled}
          loading={ctrl.isSaving}
          title="Save (Ctrl+S) · Guardar mapa"
          aria-keyshortcuts="Control+S Meta+S"
        >
          Guardar mapa
        </Button>
      </form>

      <label>
        Imagen de fondo{" "}
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          disabled={ctrl.disabled}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            ctrl.handleUploadBackground(file);
          }}
        />
      </label>

      <Button
        type="button"
        variant="secondary"
        disabled={ctrl.disableRemoveBackground}
        onClick={ctrl.handleRemoveBackground}
      >
        Quitar fondo
      </Button>

      <MapSizeControls
        disabled={ctrl.disabled}
        customMode={ctrl.customMode}
        presetId={ctrl.presetId}
        sizeControl={ctrl.sizeControl}
        onChangePreset={ctrl.changePreset}
        onSubmitCustomSize={ctrl.handleSubmitCustomSize}
      />

      <Button
        type="button"
        variant="secondary"
        disabled={ctrl.disabled}
        onClick={() => ctrl.setConfirming("new")}
      >
        Nuevo mapa
      </Button>

      <label className="map-list-field">
        Mapas guardados{" "}
        <select
          aria-label="Mapas guardados"
          value={ctrl.choice}
          onChange={(e) => ctrl.setChoice(e.target.value)}
        >
          <option value="">Seleccionar…</option>
          {ctrl.maps.map((map) => (
            <option key={map.idMapa} value={map.idMapa}>
              {map.nombre}
            </option>
          ))}
        </select>
      </label>

      {ctrl.hasMapsData && (
        <p role="status" aria-live="polite">
          {ctrl.isFetchingNextPage
            ? "Cargando más mapas…"
            : ctrl.maps.length === 0
              ? "No hay mapas guardados."
              : `Se cargaron ${ctrl.maps.length} ${ctrl.maps.length === 1 ? "mapa" : "mapas"} guardados.`}
        </p>
      )}

      {ctrl.hasNextPage && (
        <Button
          type="button"
          variant="secondary"
          loading={ctrl.isFetchingNextPage}
          aria-busy={ctrl.isFetchingNextPage}
          disabled={ctrl.disabled || ctrl.isFetchingNextPage}
          onClick={ctrl.fetchNextMaps}
        >
          {ctrl.isFetchingNextPage ? "Cargando mapas…" : "Cargar más mapas"}
        </Button>
      )}

      <Button
        type="button"
        variant="secondary"
        disabled={ctrl.disabled || !ctrl.choice}
        loading={ctrl.isOpening}
        onClick={() => ctrl.setConfirming("load")}
      >
        Cargar
      </Button>

      <Button
        type="button"
        variant="secondary"
        disabled={ctrl.disabled || !ctrl.choice}
        loading={ctrl.isDeleting}
        onClick={() => ctrl.setConfirming("delete")}
      >
        Eliminar
      </Button>

      <MapFeedbackAlerts
        message={ctrl.message}
        loading={ctrl.loading}
        busy={ctrl.busy}
        loadFailed={ctrl.loadFailed}
        needsLogin={ctrl.needsLogin}
        onRetryInit={() => void ctrl.initialize()}
        onRetryOperation={ctrl.retry}
        listError={ctrl.listErrorMessage}
        listNeedsLogin={ctrl.listNeedsLogin}
        listFetching={ctrl.listFetching}
        onRetryList={ctrl.refetchMaps}
      />

      <MapConfirmDialogs
        confirming={ctrl.confirming}
        onCancel={() => ctrl.setConfirming(null)}
        onConfirmNew={ctrl.confirmNew}
        onConfirmLoad={ctrl.confirmLoad}
        onConfirmDelete={ctrl.confirmDelete}
      />
    </section>
  );
}