import "next-auth";
import "next-auth/jwt";

declare module "next-auth" {
    interface User {
        rol: string;
        idEmp: string;
    }
    interface Session {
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
    }
}
