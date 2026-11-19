import { afterEach, expect, it, vi } from "vitest";
vi.mock("next/navigation", () => ({ notFound: () => { throw new Error("404"); } }));
import VisitorMapPreviewPage from "@/app/preview/mapa-visitante/page";
afterEach(() => vi.unstubAllEnvs());
it("la demostración se limita a desarrollo", () => {
  vi.stubEnv("NODE_ENV", "production");
  expect(() => VisitorMapPreviewPage()).toThrow("404");
  vi.stubEnv("NODE_ENV", "development");
  expect(VisitorMapPreviewPage()).toBeTruthy();
});
