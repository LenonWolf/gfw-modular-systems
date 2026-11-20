// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CompassRose } from "@/components/map/compass-rose";

describe("CompassRose", () => {
  it("dibuja una rosa decorativa con la letra N", () => {
    const { container } = render(<CompassRose size={48} />);

    expect(container.querySelector('[data-compass="rose"]')).toBeTruthy();
    expect(screen.getByText("N")).toBeTruthy();
  });
});
