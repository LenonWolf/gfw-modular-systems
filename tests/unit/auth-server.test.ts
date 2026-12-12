import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CredentialsConfig } from "next-auth/providers/credentials";
const mocks = vi.hoisted(() => ({ find: vi.fn(), update: vi.fn(), session: vi.fn(), verify: vi.fn(), dummy: vi.fn(), audit: vi.fn(), download: vi.fn(), token: vi.fn() }));
vi.mock("@/lib/prisma",()=>({default:{administrador:{findUnique:mocks.find,update:mocks.update}}}));
vi.mock("next-auth",()=>({getServerSession:mocks.session}));
vi.mock("next-auth/jwt",()=>({getToken:mocks.token}));
vi.mock("@/lib/password",()=>({verifyPassword:mocks.verify,verifyPasswordDummy:mocks.dummy}));
vi.mock("@/lib/audit",()=>({registrarBitacora:mocks.audit}));
vi.mock("@/lib/server/logo",()=>({downloadLogo:mocks.download}));
import { authOptions } from "@/lib/auth";
import { authorizedAccount } from "@/lib/server/session";
import { GET } from "@/app/api/empresa/logo/route";
const admin = { idAdmin:"admin-a",idEmp:"company-a",nombreAdmin:"Admin QA",correoAdmin:"qa@example.com",rolAdmin:"ADMIN_EMPRESA",contraseniaAdmin:"fake-hash",cuentaActivada:true,secretoMFA:null,intentosFallidos:0,bloqueadoHasta:null,credencialesActualizadasEn:new Date("2026-11-01T00:00:00.000Z"),empresa:{idEmp:"company-a",razonSocial:"Empresa A",estatusEmp:"ACTIVO",logo:"company-a/logo.webp"} };
const authorize = (authOptions.providers[0] as CredentialsConfig & {options:CredentialsConfig}).options.authorize;
const revalidateAuthorize = (authOptions.providers[1] as CredentialsConfig & {options:CredentialsConfig}).options.authorize;
const login = () => authorize({correoAdmin:"qa@example.com",contraseniaAdmin:"password-existing"},{method:"POST",headers:{},body:{},query:{}});
const revalidate = (contraseniaAdmin = "password-existing", extra: Record<string, string> = {}) =>
  revalidateAuthorize({contraseniaAdmin, csrfToken:"test-csrf", callbackUrl:"/mapa", json:"true", redirect:"false", ...extra},{method:"POST",headers:{cookie:"next-auth.session-token=encrypted"},body:{},query:{}});
beforeEach(()=>{vi.clearAllMocks(); mocks.find.mockResolvedValue(structuredClone(admin));mocks.verify.mockResolvedValue(true);mocks.session.mockResolvedValue({user:{idAdmin:"admin-a"}});mocks.download.mockResolvedValue(new Uint8Array([1,2,3]));mocks.token.mockResolvedValue({idAdmin:"admin-a",credV:admin.credencialesActualizadasEn.getTime(),revalidableHasta:Date.now()+60*60*1000});});
describe("credentials authorization",()=>{
  it("uses aligned routes and returns safe identity on valid login",async()=>{
    expect(authOptions.pages).toEqual({signIn:"/iniciar-sesion",error:"/iniciar-sesion"}); const result=await login();
    expect(result).toMatchObject({id:"admin-a",idEmp:"company-a",rol:"ADMIN_EMPRESA"});expect(result).not.toHaveProperty("contraseniaAdmin");expect(mocks.audit).toHaveBeenCalledWith(expect.objectContaining({accion:"LOGIN_OK"}));
  });
  it("denies unknown, blocked, inactive and unsupported MFA identities",async()=>{
    mocks.find.mockResolvedValue(null);expect(await login()).toBeNull();expect(mocks.dummy).toHaveBeenCalled();
    mocks.find.mockResolvedValue({...admin,bloqueadoHasta:new Date(Date.now()+60000)});expect(await login()).toBeNull();
    mocks.find.mockResolvedValue({...admin,empresa:{...admin.empresa,estatusEmp:"INACTIVO"}});expect(await login()).toBeNull();
    mocks.find.mockResolvedValue({...admin,cuentaActivada:false});expect(await login()).toBeNull();
    mocks.find.mockResolvedValue({...admin,secretoMFA:"test-secret"});expect(await login()).toBeNull();
  });
  it("rechaza con respuesta genérica las cuentas que aún no activan su invitación",async()=>{
    mocks.find.mockResolvedValue({...admin,cuentaActivada:false});
    expect(await login()).toBeNull();
    expect(await revalidate()).toBeNull();
    expect(mocks.audit).not.toHaveBeenCalled();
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
describe("session revalidation credentials",()=>{
  it("uses a two-hour transport cookie and validates only the current account",async()=>{
    expect(authOptions.session?.maxAge).toBe(60*60*2);
    const result=await revalidate();
    expect(result).toMatchObject({id:"admin-a",idEmp:"company-a"});
    expect(mocks.find).toHaveBeenCalledWith({where:{idAdmin:"admin-a"},include:{empresa:{select:{estatusEmp:true}}}});
    expect(mocks.audit).toHaveBeenCalledWith(expect.objectContaining({accion:"REVALIDACION_OK"}));
    const params = mocks.token.mock.calls[0][0];
    expect(params.req.headers.get("cookie")).toContain("next-auth.session-token=encrypted");
  });
  it("rejects extra credentials and expired revalidation windows",async()=>{
    expect(await revalidate("password-existing",{correoAdmin:"qa@example.com"})).toBeNull();
    expect(mocks.token).not.toHaveBeenCalled();
    mocks.token.mockResolvedValueOnce({idAdmin:"admin-a",credV:admin.credencialesActualizadasEn.getTime(),revalidableHasta:Date.now()-1});
    expect(await revalidate()).toBeNull();
    expect(mocks.find).not.toHaveBeenCalled();
  });
  it("rejects a token whose credential version no longer matches Prisma",async()=>{
    mocks.token.mockResolvedValueOnce({idAdmin:"admin-a",credV:admin.credencialesActualizadasEn.getTime()+1,revalidableHasta:Date.now()+60000});
    expect(await revalidate()).toBeNull();
    expect(mocks.dummy).toHaveBeenCalledWith("password-existing");
    expect(mocks.verify).not.toHaveBeenCalled();
  });
  it("records a failed revalidation without exposing the account",async()=>{
    mocks.verify.mockResolvedValue(false);
    expect(await revalidate()).toBeNull();
    expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({data:expect.objectContaining({intentosFallidos:1,bloqueadoHasta:null})}));
    expect(mocks.audit).toHaveBeenCalledWith(expect.objectContaining({accion:"REVALIDACION_FALLIDA"}));
  });
  it("records failed revalidation and locks on the fifth wrong password",async()=>{
    mocks.verify.mockResolvedValue(false);
    mocks.find.mockResolvedValue({...admin,intentosFallidos:4});
    expect(await revalidate()).toBeNull();
    expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({data:expect.objectContaining({intentosFallidos:0,bloqueadoHasta:expect.any(Date)})}));
    expect(mocks.audit).toHaveBeenCalledWith(expect.objectContaining({accion:"REVALIDACION_BLOQUEO"}));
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
