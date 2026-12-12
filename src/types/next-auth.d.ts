import "next-auth";
import "next-auth/jwt";

declare module "next-auth" {
    interface User {
        rol: string;
        idEmp: string;
        credV: number;
    }
    interface Session {
        // true cuando las credenciales cambiaron despues de emitir la sesion
        invalido?: boolean;
        // true cuando no se pudo comprobar la marca por un fallo temporal
        authError?: boolean;
        expiraEn?: number;
        revalidableHasta?: number;
        user: {
            idAdmin: string;
            rol: string;
            idEmp: string;
            name?: string | null;
            email?: string | null;
        };
    }
}

declare module "next-auth/jwt" {
    interface JWT {
        idAdmin: string;
        rol: string;
        idEmp: string;
        credV?: number;
        invalido?: boolean;
        authError?: boolean;
        expiraEn?: number;
        revalidableHasta?: number;
    }
}
