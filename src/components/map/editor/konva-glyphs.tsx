"use client";

import { Circle, Group, Line, Path, Text } from "react-konva";
import {
    getCompassLabelPosition,
    getCompassNorthPoints,
    getCompassSouthLine,
    getCompassTicks,
} from "@/lib/mapas/compass";
import { doorArcPath, getDoorVisual, type Door } from "@/lib/mapas/doors";
import { COMPASS_STYLE, DOOR_STYLE } from "@/lib/mapas/map-visual-style";

export function CompassRoseKonva() {
    const ticks = getCompassTicks();
    const north = getCompassNorthPoints();
    const [southStart, southEnd] = getCompassSouthLine();
    const label = getCompassLabelPosition();

    return (
        <Group listening={false}>
        <Circle
            x={COMPASS_STYLE.centerX}
            y={COMPASS_STYLE.centerY}
            radius={COMPASS_STYLE.radius}
            fill={COMPASS_STYLE.disc}
            stroke={COMPASS_STYLE.discStroke}
            strokeWidth={COMPASS_STYLE.discStrokeWidth}
        />
        <Circle
            x={COMPASS_STYLE.centerX}
            y={COMPASS_STYLE.centerY}
            radius={COMPASS_STYLE.ringRadius}
            stroke={COMPASS_STYLE.ring}
            strokeWidth={COMPASS_STYLE.ringStrokeWidth}
        />
        {ticks.map((tick, index) => (
            <Line
            key={`compass-tick-${index}`}
            points={[tick.start.x, tick.start.y, tick.end.x, tick.end.y]}
            stroke={tick.major ? COMPASS_STYLE.majorTick : COMPASS_STYLE.minorTick}
            strokeWidth={
                tick.major
                ? COMPASS_STYLE.majorTickWidth
                : COMPASS_STYLE.minorTickWidth
            }
            />
        ))}
        <Line
            points={[southStart.x, southStart.y, southEnd.x, southEnd.y]}
            stroke={COMPASS_STYLE.south}
            strokeWidth={COMPASS_STYLE.southWidth}
            lineCap="round"
        />
        <Line
            points={north.flatMap((point) => [point.x, point.y])}
            closed
            fill={COMPASS_STYLE.north}
            stroke={COMPASS_STYLE.northStroke}
            strokeWidth={COMPASS_STYLE.northStrokeWidth}
        />
        <Text
            x={label.x - 12}
            y={label.y - 8}
            width={24}
            height={16}
            text="N"
            align="center"
            verticalAlign="middle"
            fontFamily={COMPASS_STYLE.labelFontFamily}
            fontSize={COMPASS_STYLE.labelFontSize}
            fontStyle="bold"
            fill={COMPASS_STYLE.label}
            listening={false}
        />
        </Group>
    );
}

type DoorGlyphProps = {
    points: number[];
    door: Door;
    ghost?: boolean;
    invalid?: boolean;
    emphasized?: boolean;
};

export function DoorGlyph({
    points,
    door,
    ghost = false,
    invalid = false,
    emphasized = false,
}: DoorGlyphProps) {
    const visual = getDoorVisual(points, door);
    if (!visual) return null;

    const { hinge, end, tip, width } = visual;
    const halo = invalid ? DOOR_STYLE.invalidHalo : DOOR_STYLE.halo;
    const accent = invalid ? DOOR_STYLE.invalidAccent : DOOR_STYLE.accent;
    const barWidth = ghost
        ? emphasized
        ? DOOR_STYLE.ghostEmphasizedBarWidth
        : DOOR_STYLE.ghostBarWidth
        : emphasized
        ? DOOR_STYLE.emphasizedBarWidth
        : DOOR_STYLE.barWidth;
    const arcHaloWidth = ghost
        ? DOOR_STYLE.ghostArcHaloWidth
        : DOOR_STYLE.arcHaloWidth;
    const arcWidth = ghost ? DOOR_STYLE.ghostArcWidth : DOOR_STYLE.arcWidth;
    const leafHaloWidth = emphasized
        ? DOOR_STYLE.emphasizedLeafHaloWidth
        : DOOR_STYLE.leafHaloWidth;
    const leafWidth = emphasized
        ? DOOR_STYLE.emphasizedLeafWidth
        : DOOR_STYLE.leafWidth;
    const dash = ghost ? [8, 6] : undefined;

    return (
        <>
        <Line
            points={[hinge.x, hinge.y, end.x, end.y]}
            stroke={halo}
            strokeWidth={barWidth + DOOR_STYLE.barHaloExtra}
            lineCap="round"
            dash={dash}
            listening={false}
        />
        <Line
            points={[hinge.x, hinge.y, end.x, end.y]}
            stroke={accent}
            strokeWidth={barWidth}
            lineCap="round"
            dash={dash}
            hitStrokeWidth={ghost ? 0 : 20}
            listening={!ghost}
        />
        <Path
            data={doorArcPath(hinge, width, tip, end)}
            stroke={halo}
            strokeWidth={arcHaloWidth}
            listening={false}
        />
        <Path
            data={doorArcPath(hinge, width, tip, end)}
            stroke={accent}
            strokeWidth={arcWidth}
            listening={false}
        />
        <Line
            points={[hinge.x, hinge.y, tip.x, tip.y]}
            stroke={halo}
            strokeWidth={leafHaloWidth}
            lineCap="round"
            listening={false}
        />
        <Line
            points={[hinge.x, hinge.y, tip.x, tip.y]}
            stroke={accent}
            strokeWidth={leafWidth}
            lineCap="round"
            listening={false}
        />
        <Circle
            x={hinge.x}
            y={hinge.y}
            radius={
            emphasized ? DOOR_STYLE.emphasizedHingeRadius : DOOR_STYLE.hingeRadius
            }
            fill={accent}
            stroke={halo}
            strokeWidth={DOOR_STYLE.hingeStrokeWidth}
            listening={false}
        />
        </>
    );
}