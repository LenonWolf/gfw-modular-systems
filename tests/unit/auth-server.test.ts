import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CredentialsConfig } from "next-auth/providers/credentials";
const mocks = vi.hoisted(() => ({ find: vi.fn(), update: vi.fn(), session: vi.fn(), verify: vi.fn(), dummy: vi.fn(), audit: vi.fn(), download: vi.fn() }));
vi.mock("@/lib/prisma",()=>({default:{administrador:{findUnique:mocks.find,update:mocks.update}}}));
vi.mock("next-auth",()=>({getServerSession:mocks.session}));
vi.mock("@/lib/password",()=>({verifyPassword:mocks.verify,verifyPasswordDummy:mocks.dummy}));
vi.mock("@/lib/audit",()=>({registrarBitacora:mocks.audit}));
vi.mock("@/lib/server/logo",()=>({downloadLogo:mocks.download}));
import { authOptions } from "@/lib/auth";
import { authorizedAccount } from "@/lib/server/session";
import { GET } from "@/app/api/empresa/logo/route";
const admin = { idAdmin:"admin-a",idEmp:"company-a",nombreAdmin:"Admin QA",correoAdmin:"qa@example.com",rolAdmin:"ADMIN_EMPRESA",contraseniaAdmin:"fake-hash",secretoMFA:null,intentosFallidos:0,bloqueadoHasta:null,credencialesActualizadasEn:new Date("2026-11-01T00:00:00.000Z"),empresa:{idEmp:"company-a",razonSocial:"Empresa A",estatusEmp:"ACTIVO",logo:"company-a/logo.webp"} };
const authorize = (authOptions.providers[0] as CredentialsConfig & {options:CredentialsConfig}).options.authorize;
const login = () => authorize({correoAdmin:"qa@example.com",contraseniaAdmin:"password-existing"},{method:"POST",headers:{},body:{},query:{}});
beforeEach(()=>{vi.clearAllMocks(); mocks.find.mockResolvedValue(structuredClone(admin));mocks.verify.mockResolvedValue(true);mocks.session.mockResolvedValue({user:{idAdmin:"admin-a"}});mocks.download.mockResolvedValue(new Uint8Array([1,2,3]));});
describe("credentials authorization",()=>{
  it("uses aligned routes and returns safe identity on valid login",async()=>{
    expect(authOptions.pages).toEqual({signIn:"/iniciar-sesion",error:"/iniciar-sesion"}); const result=await login();
    expect(result).toMatchObject({id:"admin-a",idEmp:"company-a",rol:"ADMIN_EMPRESA"});expect(result).not.toHaveProperty("contraseniaAdmin");expect(mocks.audit).toHaveBeenCalledWith(expect.objectContaining({accion:"LOGIN_OK"}));
  });
  it("denies unknown, blocked, inactive and unsupported MFA identities",async()=>{
    mocks.find.mockResolvedValue(null);expect(await login()).toBeNull();expect(mocks.dummy).toHaveBeenCalled();
    mocks.find.mockResolvedValue({...admin,bloqueadoHasta:new Date(Date.now()+60000)});expect(await login()).toBeNull();
    mocks.find.mockResolvedValue({...admin,empresa:{...admin.empresa,estatusEmp:"INACTIVO"}});expect(await login()).toBeNull();
    mocks.find.mockResolvedValue({...admin,secretoMFA:"test-secret"});expect(await login()).toBeNull();
  });
  it("blocks on the fifth sequential failure and accepts after expiry",async()=>{
    let state: Record<string,unknown>={...admin};mocks.find.mockImplementation(async()=>structuredClone(state));mocks.verify.mockResolvedValue(false);
    mocks.update.mockImplementation(async({data}:{data:Record<string,unknown>})=>{state={...state,...data};return state;});
    for(let attempt=0;attempt<5;attempt++)expect(await login()).toBeNull();
    expect(state.bloqueadoHasta).toBeInstanceOf(Date);expect(mocks.audit).toHaveBeenCalledWith(expect.objectContaining({accion:"LOGIN_BLOQUEO"}));
    mocks.verify.mockResolvedValue(true);expect(await login()).toBeNull();state.bloqueadoHasta=new Date(Date.now()-1000);expect(await login()).toMatchObject({id:"admin-a"});
  });
  it("rejects invalid payload without querying accounts",async()=>{
    expect(await authorize({correoAdmin:"invalid",contraseniaAdmin:""},{method:"POST",headers:{},body:{},query:{}})).toBeNull();expect(mocks.find).not.toHaveBeenCalled();
  });
  it.each(["find", "update", "audit"] as const)("denies access without exposing internal errors when %s fails",async(operation)=>{
    mocks.update.mockResolvedValue({});mocks.audit.mockResolvedValue(undefined);
    mocks[operation].mockRejectedValueOnce(new Error("private-database-detail"));
    const log=vi.spyOn(console,"error").mockImplementation(()=>{});
    try {
      expect(await login()).toBeNull();
      expect(log).toHaveBeenCalledWith("[AUTH_ERROR]",{type:"Error"});
      expect(JSON.stringify(log.mock.calls)).not.toContain("private-database-detail");
    } finally { log.mockRestore(); }
  });
});
describe("protected account and image",()=>{
  it("never queries account data without session",async()=>{mocks.session.mockResolvedValue(null);expect(await authorizedAccount()).toBeNull();expect(mocks.find).not.toHaveBeenCalled();expect((await GET()).status).toBe(401);});
  it("derives account identity from server session and denies missing/inactive data",async()=>{
    await authorizedAccount();expect(mocks.find).toHaveBeenCalledWith(expect.objectContaining({where:{idAdmin:"admin-a"}}));
    mocks.find.mockResolvedValue(null);await expect(authorizedAccount()).rejects.toMatchObject({status:403});
    mocks.find.mockResolvedValue({...admin,empresa:{...admin.empresa,estatusEmp:"SUSPENDIDO"}});expect((await GET()).status).toBe(403);
  });
  it("downloads only the authorized tenant image and never caches publicly",async()=>{
    const response=await GET();expect(response.status).toBe(200);expect(mocks.download).toHaveBeenCalledWith("company-a/logo.webp");expect(response.headers.get("cache-control")).toBe("private, no-store");expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    mocks.find.mockResolvedValue({...admin,empresa:{...admin.empresa,logo:null}});expect((await GET()).status).toBe(404);
  });
});
