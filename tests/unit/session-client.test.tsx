// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { renderWithQueryClient as render } from "./query-test-utils";
const mocks = vi.hoisted(()=>({signIn:vi.fn(),getSession:vi.fn(),signOut:vi.fn(),replace:vi.fn(),refresh:vi.fn()}));
vi.mock("next-auth/react",()=>({signIn:mocks.signIn,getSession:mocks.getSession,signOut:mocks.signOut}));
vi.mock("next/navigation",()=>({useRouter:()=>({replace:mocks.replace,refresh:mocks.refresh})}));
vi.mock("next/link",()=>({default:({children,href,...props}:{children:React.ReactNode;href:string})=><a href={href} {...props}>{children}</a>}));
import { LoginForm, RegistrationForm } from "@/components/onboarding/forms";
import { LogoutButton } from "@/components/onboarding/session-actions";
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
beforeEach(()=>{vi.clearAllMocks();mocks.signIn.mockResolvedValue({ok:true,error:null});mocks.getSession.mockResolvedValue({user:{idAdmin:"a"}});});
async function enterLogin() {
 render(<LoginForm />);
 fireEvent.change(screen.getByLabelText("Correo del administrador"),{target:{value:"qa@example.com"}});
 fireEvent.change(screen.getByLabelText("Contraseña",{exact:true}),{target:{value:"existing-password"}});
 fireEvent.click(screen.getByRole("button",{name:"Iniciar sesión"}));
 await waitFor(()=>expect(mocks.signIn).toHaveBeenCalled());
}
it("opens the panel after credentials are confirmed without an extra session request",async()=>{
 await enterLogin();await waitFor(()=>expect(mocks.replace).toHaveBeenCalledWith("/panel"));
 expect(mocks.signIn).toHaveBeenCalledWith("credentials",{correoAdmin:"qa@example.com",contraseniaAdmin:"existing-password",redirect:false});
 expect(mocks.getSession).not.toHaveBeenCalled();expect(mocks.refresh).not.toHaveBeenCalled();
 expect((screen.getByLabelText("Contraseña",{exact:true}) as HTMLInputElement).value).toBe("");
});
it("does not redirect on rejected credentials",async()=>{
 mocks.signIn.mockResolvedValue({ok:false,error:"CredentialsSignin"});await enterLogin();await screen.findByText(/No pudimos iniciar sesión/);expect(mocks.replace).not.toHaveBeenCalled();cleanup();
 expect(mocks.getSession).not.toHaveBeenCalled();
});
it("prevents duplicate requests while the provider is pending",async()=>{
 let finish: (result:{ok:boolean;error:null})=>void=()=>{};mocks.signIn.mockImplementation(()=>new Promise(resolve=>{finish=resolve;}));await enterLogin();
 expect((screen.getByRole("button",{name:/Iniciando sesión/}) as HTMLButtonElement).disabled).toBe(true);expect(mocks.signIn).toHaveBeenCalledTimes(1);finish({ok:true,error:null});await waitFor(()=>expect(mocks.replace).toHaveBeenCalled());
});
it("invokes logout and recovers the control on service failure",async()=>{
 mocks.signOut.mockRejectedValue(new Error("test failure"));render(<LogoutButton />);fireEvent.click(screen.getByRole("button",{name:"Cerrar sesión"}));
 await screen.findByRole("alert");expect(mocks.signOut).toHaveBeenCalledWith({redirect:false});expect((screen.getByRole("button",{name:"Cerrar sesión"}) as HTMLButtonElement).disabled).toBe(false);
});
it("reports an unconfirmed registration failure and clears its password",async()=>{
 vi.stubGlobal("fetch",vi.fn().mockRejectedValue(new DOMException("timeout","AbortError")));render(<RegistrationForm />);
 const change=(label:string,value:string)=>fireEvent.change(screen.getByLabelText(label,{exact:true}),{target:{value}});
 change("Razón social","Empresa QA");change("Correo empresarial","company@example.com");change("RFC","ABC200101AB1");change("Giro de la empresa","Consultoría");change("Estado","16");change("Municipio o alcaldía","16053");
 fireEvent.click(screen.getByRole("button",{name:"Continuar"}));
 await screen.findByLabelText("Nombre completo");
 change("Nombre completo","Admin QA");change("Correo del administrador","qa@example.com");change("Contraseña","Una frase de prueba 1!");change("Confirmar contraseña","Una frase de prueba 1!");
 fireEvent.click(screen.getByRole("button",{name:"Crear empresa y cuenta"}));
 await screen.findByText(/No pudimos confirmar el resultado/);expect((screen.getByLabelText("Contraseña",{exact:true}) as HTMLInputElement).value).toBe("");expect(mocks.replace).not.toHaveBeenCalled();
});
it("muestra el aviso de bloqueo y mantiene el mismo mensaje genérico ante cualquier rechazo",async()=>{
 const messages:string[]=[];
 for (const error of ["CredentialsSignin","AccessDenied"]) {
  mocks.signIn.mockResolvedValue({ok:false,error});await enterLogin();
  const alert=await screen.findByRole("alert");
  messages.push(alert.querySelector("span:not([aria-hidden='true'])")?.textContent ?? "");
  expect(screen.getByText(/después de 5 intentos fallidos el acceso se bloquea durante 15 minutos/)).toBeTruthy();
  expect(screen.getByRole("link",{name:"¿Olvidaste tu contraseña?"}).getAttribute("href")).toBe("/recuperar-contrasena");
  cleanup();
 }
 expect(messages[0]).toBe("No pudimos iniciar sesión. Revisa tus datos e inténtalo de nuevo.");
 expect(messages[1]).toBe(messages[0]);
});
