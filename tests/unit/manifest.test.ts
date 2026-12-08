import { describe, expect, it } from "vitest";
import manifest from "@/app/manifest";

describe("PWA manifest", () => {
  it("declares install metadata and the rasterized app icons", () => {
    expect(manifest()).toEqual({
      name: "GFW Modular Systems",
      short_name: "GFW SCRE",
      start_url: "/",
      display: "standalone",
      theme_color: "#113323",
      background_color: "#a9c2b6",
      icons: [
        {
          src: "/icons/icon-192x192.png",
          sizes: "192x192",
          type: "image/png",
        },
        {
          src: "/icons/icon-512x512.png",
          sizes: "512x512",
          type: "image/png",
        },
        {
          src: "/icons/icon-maskable-512x512.png",
          sizes: "512x512",
          type: "image/png",
          purpose: "maskable",
        },
      ],
    });
  });
});
