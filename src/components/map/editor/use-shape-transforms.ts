"use client";

import type { ShapeTransformDeps } from "./transforms/shape-transform-deps";
import { useSelectionActions } from "./transforms/use-selection-actions";
import { useShapeDrag } from "./transforms/use-shape-drag";
import { useRotateTransform } from "./transforms/use-rotate-transform";
import { useClipboard } from "./transforms/use-clipboard";
import { useScaleTransform } from "./transforms/use-scale-transform";

export type { ShapeTransformDeps } from "./transforms/shape-transform-deps";

// Reúne las transformaciones del editor. Cada grupo vive en su propio hook dentro de ./transforms
export function useShapeTransforms(deps: ShapeTransformDeps) {
    return {
        ...useSelectionActions(deps),
        ...useShapeDrag(deps),
        ...useRotateTransform(deps),
        ...useClipboard(deps),
        ...useScaleTransform(deps),
    };
}
