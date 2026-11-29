import nextEnv from "@next/env";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium, expect } from "@playwright/test";

nextEnv.loadEnvConfig(process.cwd());
if (!process.argv.includes("--run-development-check")) {
  throw new Error("Use --run-development-check only with the authorized development database. Creates synthetic accounts and deactivates them afterward; audit entries are retained.");
}
const origin = new URL(process.env.NEXTAUTH_URL).origin;
const target = new URL(origin);
if (!["localhost", "127.0.0.1"].includes(target.hostname) || process.env.NODE_ENV === "production") {
  throw new Error("This check requires a local development server.");
}
target.hostname = "127.0.0.1";
const db = new PrismaClient();
const run = randomBytes(8).toString("hex");
const companyEmails = new Set();
const rfcs = new Set();
const report = { startedAt: new Date().toISOString(), run, scope: "authorized-development-without-storage", checks: [], storageTested: false };
const reportDirectory = "test-results/auth-integration";
let browser;
function check(name, condition) {
  report.checks.push({ name, passed: Boolean(condition) });
  if (!condition) throw new Error(`Check failed: ${name}`);
  console.log(`PASS ${name}`);
}
function fixture(label) {
  const slug = label.toLowerCase();
  let rfc;
  do { rfc = `Q${Array.from(randomBytes(2), byte => String.fromCharCode(65 + byte % 26)).join("")}261023${randomBytes(2).toString("hex").slice(0, 3).toUpperCase()}`; } while (rfcs.has(rfc));
  rfcs.add(rfc);
  const datos = {
    razonSocial: `QA integration ${run} ${label}`, correoEmp: `empresa-${run}-${slug}@example.com`, rfc,
    giro: "Pruebas de software", estadoEmp: "16", municipioEmp: "16053",
    nombreAdmin: `Administrador QA ${label}`, correoAdmin: `admin-${run}-${slug}@example.com`,
    contrasenia: `Qa1!${randomBytes(24).toString("base64url")}`,
  };
  return datos;
}
function client() {
  const cookies = new Map();
  return async (path, options = {}) => {
    const headers = new Headers(options.headers);
    headers.set("Origin", origin);
    if (cookies.size) headers.set("Cookie", [...cookies].map(([key, value]) => `${key}=${value}`).join("; "));
    const response = await fetch(new URL(path, target), { ...options, headers, redirect: "manual", signal: AbortSignal.timeout(45000) });
    for (const cookie of response.headers.getSetCookie()) {
      const pair = cookie.split(";")[0], index = pair.indexOf("=");
      cookies.set(pair.slice(0, index), pair.slice(index + 1));
    }
    return response;
  };
}
const anonymous = client();
async function register(data) {
  companyEmails.add(data.correoEmp);
  const response = await anonymous("/api/auth/registro", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
  return { status: response.status, body: await response.json().catch(() => null) };
}
async function login(request, data, password = data.contrasenia) {
  const { csrfToken } = await (await request("/api/auth/csrf")).json();
  const response = await request("/api/auth/callback/credentials", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ csrfToken, correoAdmin: data.correoAdmin, contraseniaAdmin: password, callbackUrl: `${origin}/panel`, json: "true" }),
  });
  const body = await response.json().catch(() => null);
  const error = new URL(body?.url ?? "/", origin).searchParams.get("error");
  check("auth response contains no internal error details", !error || error === "CredentialsSignin");
  return response.status;
}
async function signout(request) {
  const { csrfToken } = await (await request("/api/auth/csrf")).json();
  await request("/api/auth/signout", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ csrfToken, callbackUrl: `${origin}/iniciar-sesion`, json: "true" }) });
}

try {
  check("anonymous panel redirects to login", (await anonymous("/panel")).headers.get("location") === "/iniciar-sesion");
  check("anonymous logo is private", (await anonymous("/api/empresa/logo")).status === 401);
  const a = fixture("a"), b = fixture("b");
  for (const data of [a, b]) {
    const created = await register(data);
    check("registration without logo returns confirmed 201", created.status === 201 && created.body?.ok === true);
  }
  const account = await db.administrador.findUniqueOrThrow({ where: { correoAdmin: a.correoAdmin }, include: { empresa: true } });
  const other = await db.administrador.findUniqueOrThrow({ where: { correoAdmin: b.correoAdmin }, select: { idEmp: true } });
  check("password is hashed and verifies", account.contraseniaAdmin !== a.contrasenia && await bcrypt.compare(a.contrasenia, account.contraseniaAdmin));
  check("server assigns company role and manager", account.rolAdmin === "ADMIN_EMPRESA" && account.esEncargado && account.empresa.estatusEmp === "ACTIVO");
  check("optional logo is null", account.empresa.logo === null);
  for (const field of ["rfc", "correoEmp", "correoAdmin"]) {
    const first = fixture(`${field}-1`), second = fixture(`${field}-2`);
    second[field] = first[field];
    const results = await Promise.all([register(first), register(second)]);
    check(`concurrent ${field} duplicate creates only one account`, results.map(result => result.status).sort().join(",") === "201,409");
    check(`concurrent ${field} duplicate creates only one account`, results.map(result => result.status).sort((a, b) => a - b).join(",") === "201,409");
    const conflict = results.find(result => result.status === 409);
    check(`concurrent ${field} conflict is generic`, Object.keys(conflict.body ?? {}).join(",") === "error" && !Object.values(first).some(value => String(conflict.body?.error).includes(value)));
    check(`concurrent ${field} leaves no orphan company`, await db.empresa.count({ where: { correoEmp: { in: [first.correoEmp, second.correoEmp] } } }) === 1);
  }
  const request = client();
  for (let attempt = 0; attempt < 5; attempt++) check("wrong password rejected", await login(request, a, `${a.contrasenia}x`) === 401);
  const locked = await db.administrador.findUniqueOrThrow({ where: { idAdmin: account.idAdmin } });
  const remaining = locked.bloqueadoHasta?.getTime() - Date.now();
  check("five failures lock the account for fifteen minutes", remaining > 14 * 60000 && remaining <= 15 * 60000);
  check("correct password denied while locked", await login(request, a) === 401);
  await db.administrador.update({ where: { idAdmin: account.idAdmin }, data: { bloqueadoHasta: new Date(Date.now() - 1000) } });
  check("valid credentials accepted after fixture lock expires", await login(request, a) === 200);
  const session = await (await request("/api/auth/session")).json();
  check("session matches administrator and company", session?.user?.idAdmin === account.idAdmin && session?.user?.idEmp === account.idEmp);
  const response = await request(`/panel?idEmp=${other.idEmp}`), html = await response.text();
  check("panel displays only authenticated company", response.status === 200 && html.includes(a.correoAdmin) && html.includes(a.razonSocial) && !html.includes(b.razonSocial));
  check("panel is not publicly cached", !/public|s-maxage/.test(response.headers.get("cache-control") ?? ""));
  check("client company parameter does not select another logo", (await request(`/api/empresa/logo?idEmp=${other.idEmp}`)).status === 404);
  for (const path of ["/iniciar-sesion", "/registro"]) check("authenticated public access redirects to panel", (await request(path)).headers.get("location") === "/panel");
  await db.empresa.update({ where: { idEmp: account.idEmp }, data: { estatusEmp: "INACTIVO" } });
  const denied = await request("/panel"), deniedHtml = await denied.text();
  check("inactive company cannot see protected data", deniedHtml.includes("Acceso no disponible") && !deniedHtml.includes(a.correoAdmin));
  check("inactive company logo denied", (await request("/api/empresa/logo")).status === 403);
  await signout(request);
  check("inactive company login denied", await login(request, a) === 401);
  await db.empresa.update({ where: { idEmp: account.idEmp }, data: { estatusEmp: "ACTIVO" } });
  await db.administrador.update({ where: { idAdmin: account.idAdmin }, data: { secretoMFA: "qa-pending-factor" } });
  check("unsupported MFA is not bypassed", await login(request, a) === 401);
  await db.administrador.update({ where: { idAdmin: account.idAdmin }, data: { secretoMFA: null } });
  check("restored fixture can login", await login(request, a) === 200);
  const events = await db.bitacora.findMany({ where: { idEmp: account.idEmp, idAdmin: account.idAdmin }, select: { accionBit: true, historialBit: true } });
  check("registration and authentication are audited", ["REGISTRO", "LOGIN_FALLIDO", "LOGIN_BLOQUEO", "LOGIN_OK"].every(action => events.some(event => event.accionBit === action)));
  check("audit contains no password or hash", !JSON.stringify(events).includes(a.contrasenia) && !JSON.stringify(events).includes(account.contraseniaAdmin));
  await signout(request);
  check("logout removes session", !(await (await request("/api/auth/session")).json())?.user);
  check("panel protected after logout", (await request("/panel")).headers.get("location") === "/iniciar-sesion");
  browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  await page.goto(`${origin}/iniciar-sesion`);
  await page.locator("#correoAdmin").fill(a.correoAdmin);
  await page.locator("#contraseniaAdmin").fill(a.contrasenia);
  await page.getByRole("button", { name: "Iniciar sesión", exact: true }).click();
  await expect(page).toHaveURL(`${origin}/panel`, { timeout: 20000 });
  await expect(page.getByRole("heading", { name: a.razonSocial, exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: a.razonSocial, exact: true })).toBeVisible();
  check("real browser login and panel reload work", true);
  const stored = await page.evaluate(() => JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage)]));
  const sessionCookies = (await page.context().cookies()).filter(cookie => cookie.name.includes("session-token"));
  check("no credentials in web storage", ![a.contrasenia, a.correoAdmin, account.contraseniaAdmin, ...sessionCookies.map(cookie => cookie.value)].some(secret => stored.includes(secret)));
  await page.getByRole("button", { name: "Cerrar sesión", exact: true }).click();
  await expect(page).toHaveURL(`${origin}/iniciar-sesion`, { timeout: 15000 });
  await page.goBack();
  await expect(page.getByRole("heading", { name: a.razonSocial, exact: true })).toHaveCount(0);
  await page.goto(`${origin}/panel`);
  await expect(page).toHaveURL(`${origin}/iniciar-sesion`);
  check("real browser logout and back navigation stay protected", true);
  report.passed = true;
} catch (error) {
  report.passed = false;
  report.failure = { type: error.name, code: error.code, check: report.checks.findLast(result => !result.passed)?.name ?? "integration step" };
  console.error("Integration check failed.", report.failure);
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  try {
    const own = await db.empresa.findMany({ where: { correoEmp: { in: [...companyEmails] }, razonSocial: { startsWith: `QA integration ${run} ` } }, select: { idEmp: true } });
    for (const empresa of own) {
      await db.$transaction(async tx => {
        const admin = await tx.administrador.findFirst({ where: { idEmp: empresa.idEmp }, select: { idAdmin: true } });
        if (admin) {
          await tx.administrador.update({ where: { idAdmin: admin.idAdmin }, data: { secretoMFA: null, intentosFallidos: 0, bloqueadoHasta: null } });
          await tx.bitacora.create({ data: { idEmp: empresa.idEmp, idAdmin: admin.idAdmin, accionBit: "QA_FINALIZADA", entidadAfectada: "Empresa", historialBit: JSON.stringify({ run, cleanup: "synthetic-company-deactivated" }) } });
        }
        await tx.empresa.update({ where: { idEmp: empresa.idEmp }, data: { estatusEmp: "INACTIVO" } });
      });
    }
    report.cleanup = { syntheticCompaniesDeactivated: own.length, auditRetained: true };
  } catch (error) {
    report.cleanup = { failed: true, code: error.code ?? error.name };
    report.passed = false;
    process.exitCode = 1;
  }
  report.finishedAt = new Date().toISOString();
  await mkdir(reportDirectory, { recursive: true });
  await writeFile(`${reportDirectory}/live-no-logo.json`, JSON.stringify(report, null, 2));
  await db.$disconnect();
  console.log(JSON.stringify({ passed: report.passed, checks: report.checks.length, cleanup: report.cleanup, evidence: `${reportDirectory}/live-no-logo.json` }));
}
