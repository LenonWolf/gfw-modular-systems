import { randomBytes } from "node:crypto";
import { hash, compare } from "bcryptjs";

const COST = 12;

let dummyHashPromise: Promise<string> | null = null;

function getDummyHash(): Promise<string> {
    if (!dummyHashPromise) {
        dummyHashPromise = hash(randomBytes(32).toString("hex"), COST);
    }
    return dummyHashPromise;
}

export function hashPassword(plain: string): Promise<string> {
    return hash(plain, COST);
}

export function verifyPassword(plain: string, hashed: string): Promise<boolean> {
    return compare(plain, hashed);
}

export async function verifyPasswordDummy(plain: string): Promise<false> {
    const dummyHash = await getDummyHash();
    await compare(plain, dummyHash);
    return false;
}