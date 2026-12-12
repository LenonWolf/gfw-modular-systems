"use client";

import { useCallback, useReducer, useRef, useSyncExternalStore } from "react";
import { useReducedMotion } from "motion/react";
import { sectionOrder, sections, type Section } from "./panel-navigation";

const subscribeToHydration = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;

export type PanelState = {
  section: Section;
  direction: number;
  mapId: string;
  areaId?: string;
  moduleId?: string;
};

export type PanelAction =
  | { type: "navigate"; section: Section }
  | { type: "selectMap"; mapId: string }
  | { type: "selectArea"; areaId: string | undefined }
  | { type: "openModule"; moduleId: string }
  | { type: "selectModule"; moduleId: string | undefined };

export function panelReducer(state: PanelState, action: PanelAction): PanelState {
  switch (action.type) {
    case "navigate":
      if (action.section === state.section) return state;
      return {
        ...state,
        section: action.section,
        direction: sectionOrder(action.section) >= sectionOrder(state.section) ? 1 : -1,
      };
    case "selectMap":
      return { ...state, mapId: action.mapId, areaId: undefined };
    case "selectArea":
      return { ...state, areaId: action.areaId };
    case "openModule":
      return {
        ...state,
        moduleId: action.moduleId,
        section: "modules",
        direction: sectionOrder("modules") >= sectionOrder(state.section) ? 1 : -1,
      };
    case "selectModule":
      return { ...state, moduleId: action.moduleId };
  }
}

export function usePanelState({
  validInitialMap,
  initialAreaId,
  firstMapId,
}: {
  validInitialMap?: string;
  initialAreaId?: string;
  firstMapId?: string;
}) {
  const [state, dispatch] = useReducer(panelReducer, {
    section: validInitialMap ? "maps" : "overview",
    direction: 1,
    mapId: validInitialMap ?? firstMapId ?? "",
    areaId: initialAreaId,
    moduleId: undefined,
  });
  const menu = useRef<HTMLDialogElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const reducedMotion = useReducedMotion();
  const hydrated = useSyncExternalStore(subscribeToHydration, clientSnapshot, serverSnapshot);

  const navigate = useCallback((next: Section) => {
    menu.current?.close();
    dispatch({ type: "navigate", section: next });
    if (window.scrollY > 0) window.scrollTo({ top: 0, behavior: "instant" });
    requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }));
  }, []);

  const openModule = useCallback((moduleId: string) => {
    menu.current?.close();
    dispatch({ type: "openModule", moduleId });
    requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }));
  }, []);

  const selectArea = useCallback(
    (areaId: string | undefined) => {
      dispatch({ type: "selectArea", areaId });
      if (!areaId) return;
      requestAnimationFrame(() => {
        const element = document.getElementById(`panel-area-${areaId}`);
        element?.focus({ preventScroll: true });
        element?.scrollIntoView?.({
          block: "nearest",
          behavior: reducedMotion ? "instant" : "smooth",
        });
      });
    },
    [reducedMotion],
  );

  return {
    state,
    dispatch,
    active: sections.find((item) => item.id === state.section)!,
    menu,
    menuButton,
    heading,
    hydrated,
    reducedMotion,
    navigate,
    openModule,
    selectArea,
  };
}

