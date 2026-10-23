import { beforeEach, describe, expect, it, vi } from "vitest";
import sharp from "sharp";
const storage = vi.hoisted(() => ({ upload: vi.fn(), remove: vi.fn(), download: vi.fn(), getBucket: vi.fn() }));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({ storage: { from: () => storage, getBucket: storage.getBucket } }) }));
import { prepareLogo, withRegistrationLogo, downloadLogo } from "@/lib/server/logo";
async function file(format: "png" | "jpeg" | "webp" = "png", width = 20) {
  const bytes = await sharp({ create: { width, height: 10, channels: 3, background: "#315c48" } }).toFormat(format).toBuffer();
  return new File([new Uint8Array(bytes)], `a.${format}`, { type: `image/${format}` });
}
beforeEach(() => { vi.clearAllMocks(); vi.stubEnv("SUPABASE_URL", "https://test.example"); vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test-only"); vi.stubEnv("SUPABASE_LOGOS_BUCKET", "company-logos"); storage.upload.mockResolvedValue({ error: null }); storage.remove.mockResolvedValue({ error: null }); storage.getBucket.mockResolvedValue({data:{public:false,file_size_limit:2097152},error:null}); });
describe("server logo validation", () => {
  it.each(["png","jpeg","webp"] as const)("decodes and reencodes %s without trusting browser headers", async (format) => {
    const raster = await prepareLogo(await file(format));
    expect((await sharp(raster).metadata()).format).toBe("webp");
  });
  it("rejects forged, empty, corrupt and dimension-limited files", async () => {
    for (const input of [new File([], "a.png", {type:"image/png"}),new File(["<svg></svg>"],"a.png",{type:"image/png"}),new File([new Uint8Array([137,80,78,71,13,10,26,10])],"a.png",{type:"image/png"}),await file("png",4097)]) {
      await expect(prepareLogo(input)).rejects.toMatchObject({ issues: [{ path: ["logo"] }] });
    }
  });
});
describe("registration compensation", () => {
  it("passes a private random reference on success", async () => {
    const create = vi.fn().mockResolvedValue("registered");
    expect(await withRegistrationLogo("company-a", await file(), create)).toBe("registered");
    expect(create.mock.calls[0][0]).toMatch(/^company-a\/[a-f0-9-]+\.webp$/);
    expect(storage.upload.mock.calls[0][2]).toEqual({contentType:"image/webp",upsert:false});
  });
  it("does not create accounts if upload fails", async () => {
    storage.upload.mockResolvedValue({ error: new Error("private details") }); const create=vi.fn();
    await expect(withRegistrationLogo("a",await file(),create)).rejects.toMatchObject({status:503}); expect(create).not.toHaveBeenCalled();
  });
  it("removes uploaded objects when transaction fails", async () => {
    await expect(withRegistrationLogo("a",await file(),async()=>{throw new Error("DB failure");})).rejects.toThrow("DB failure");
    expect(storage.remove).toHaveBeenCalledOnce();
  });
  it("records safe reconciliation evidence if cleanup also fails", async () => {
    const log=vi.spyOn(console,"error").mockImplementation(()=>{}); storage.remove.mockResolvedValue({error:new Error("private")});
    await expect(withRegistrationLogo("a",await file(),async()=>{throw new Error("DB failure");})).rejects.toThrow("DB failure");
    expect(log).toHaveBeenCalledWith("[LOGO_CLEANUP_PENDING]",{operationId:expect.any(String),path:expect.stringMatching(/^a\//)}); log.mockRestore();
  });
  it("requires private configuration and converts download failures to generic service errors", async () => {
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY",""); await expect(downloadLogo("a/b.webp")).rejects.toMatchObject({status:503});
  });
  it("fails closed if the configured bucket is public", async () => {
    storage.getBucket.mockResolvedValue({data:{public:true,file_size_limit:2097152},error:null});
    await expect(downloadLogo("a/b.webp")).rejects.toMatchObject({status:503});expect(storage.download).not.toHaveBeenCalled();
  });
});
