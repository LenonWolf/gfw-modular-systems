import { beforeEach, expect, it, vi } from "vitest";
const mocks=vi.hoisted(()=>({companyFind:vi.fn(),adminFind:vi.fn(),companyCreate:vi.fn(),adminCreate:vi.fn(),transaction:vi.fn(),hash:vi.fn(),audit:vi.fn()}));
vi.mock("@/lib/prisma",()=>({default:{empresa:{findFirst:mocks.companyFind},administrador:{findUnique:mocks.adminFind},$transaction:mocks.transaction}}));
vi.mock("@/lib/password",()=>({hashPassword:mocks.hash}));vi.mock("@/lib/audit",()=>({registrarBitacora:mocks.audit}));
vi.mock("@/lib/server/logo",()=>({withRegistrationLogo:async(_id:string,_file:File|null,callback:(path:string|null)=>Promise<unknown>)=>callback(null)}));
import {POST} from "@/app/api/auth/registro/route";
const payload={razonSocial:"Empresa QA",correoEmp:"company@example.com",rfc:"ABC200101AB1",giro:"Consultoría",estadoEmp:"16",municipioEmp:"16053",nombreAdmin:"Admin QA",correoAdmin:"admin@example.com",contrasenia:"Una frase de prueba 1!"};
const req=(data:unknown)=>new Request("http://localhost:3000/api/auth/registro",{method:"POST",headers:{origin:"http://localhost:3000","Content-Type":"application/json"},body:JSON.stringify(data)});
beforeEach(()=>{vi.clearAllMocks();mocks.companyFind.mockResolvedValue(null);mocks.adminFind.mockResolvedValue(null);mocks.hash.mockResolvedValue("bcrypt-test-hash");mocks.companyCreate.mockResolvedValue({idEmp:"company-a"});mocks.adminCreate.mockResolvedValue({idAdmin:"admin-a"});mocks.transaction.mockImplementation(async callback=>callback({empresa:{create:mocks.companyCreate},administrador:{create:mocks.adminCreate}}));});
it("creates the account and audit with server-assigned privileges and no plaintext persistence",async()=>{
 const response=await POST(req(payload));expect(response.status).toBe(201);expect(await response.json()).toEqual({ok:true});
 expect(mocks.adminCreate).toHaveBeenCalledWith(expect.objectContaining({data:expect.objectContaining({contraseniaAdmin:"bcrypt-test-hash",rolAdmin:"ADMIN_EMPRESA",esEncargado:true,idEmp:"company-a"})}));
 expect(mocks.audit.mock.calls[0][0]).not.toHaveProperty("contrasenia");expect(mocks.hash).toHaveBeenCalledWith(payload.contrasenia);
});
it("rejects privileged extra fields before hash or database operations",async()=>{expect((await POST(req({...payload,rolAdmin:"SUPERADMIN"}))).status).toBe(400);expect(mocks.transaction).not.toHaveBeenCalled();expect(mocks.hash).not.toHaveBeenCalled();});
it("uses a generic conflict without revealing which field exists",async()=>{mocks.companyFind.mockResolvedValue({idEmp:"exists"});const response=await POST(req(payload));expect(response.status).toBe(409);expect(await response.json()).toEqual({error:"No se pudo completar la operación"});expect(mocks.transaction).not.toHaveBeenCalled();});
