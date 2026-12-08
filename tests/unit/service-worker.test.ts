import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";

type FetchEventLike = {
  request: { method: string; url: string; mode: string };
  respondWith: ReturnType<typeof vi.fn>;
  waitUntil: ReturnType<typeof vi.fn>;
};

function createWorker(networkFetch = vi.fn(async () => new Response("online"))) {
  const listeners = new Map<string, unknown>();
  const cache = {
    addAll: vi.fn(async () => undefined),
    match: vi.fn(async () => new Response("offline")),
    put: vi.fn(async () => undefined),
  };
  const caches = {
    open: vi.fn(async () => cache),
    keys: vi.fn(async () => []),
    delete: vi.fn(async () => true),
  };
  const self = {
    location: { origin: "https://gfw.test" },
    clients: { claim: vi.fn(async () => undefined) },
    skipWaiting: vi.fn(async () => undefined),
    addEventListener: (type: string, listener: unknown) => listeners.set(type, listener),
  };
  const source = readFileSync(new URL("../../public/sw.js", import.meta.url), "utf8");

  runInNewContext(source, {
    self,
    caches,
    fetch: networkFetch,
    URL,
    Response,
    Promise,
  });

  return {
    cache,
    caches,
    fetch: networkFetch,
    fetchHandler: listeners.get("fetch") as (event: FetchEventLike) => void,
  };
}

function fetchEvent(path: string, method = "GET", mode = "cors"): FetchEventLike {
  return {
    request: { method, mode, url: `https://gfw.test${path}` },
    respondWith: vi.fn(),
    waitUntil: vi.fn(),
  };
}

describe("PWA service worker", () => {
  it("does not intercept writes, API calls, or non-navigation requests for sensitive routes", () => {
    const worker = createWorker();
    const events = [
      fetchEvent("/icons/icon-192x192.png", "POST"),
      fetchEvent("/api/administradores"),
      fetchEvent("/panel"),
      fetchEvent("/mapa/areas/area-id"),
      fetchEvent("/activar-cuenta/token"),
      fetchEvent("/recuperar-contrasena"),
      fetchEvent("/iniciar-sesion"),
      fetchEvent("/registro"),
    ];

    events.forEach(worker.fetchHandler);

    events.forEach((event) => expect(event.respondWith).not.toHaveBeenCalled());
    expect(worker.caches.open).not.toHaveBeenCalled();
    expect(worker.fetch).not.toHaveBeenCalled();
  });

  it("serves the offline fallback for a failed sensitive navigation without caching the page", async () => {
    const networkFetch = vi.fn(async () => {
      throw new TypeError("Network unavailable");
    });
    const worker = createWorker(networkFetch);
    const event = fetchEvent("/panel", "GET", "navigate");

    worker.fetchHandler(event);

    const response = await (event.respondWith.mock.calls[0][0] as Promise<Response>);
    expect(await response.text()).toBe("offline");
    expect(worker.caches.open).toHaveBeenCalledTimes(1);
    expect(worker.cache.put).not.toHaveBeenCalled();
  });
});
