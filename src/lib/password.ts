import { hash, compare } from "bcryptjs";

const COST = 12; // para que sea >= 10

export function hashPassword(plain: string): Promise<string> {
  return hash(plain, COST);
}

export function verifyPassword(plain: string, hashed: string): Promise<boolean> {
    return compare(plain, hashed)
}

const DUMMY_HASH = "$2b$12$CwTycUXWue0Thq9StjUM0uJ8.6ZBjfJZqW3k6QWxo5PzE8wZ0YH1u";
// este hash sirve para que no se revele si el usario existe o si el correo esta registrado
// epico

export async function verifyPasswordDummy(plain:string): Promise<false> {
    await compare(plain, DUMMY_HASH);
    return false;
}