import nextEnv from "@next/env";
import { PrismaClient } from "@prisma/client";
nextEnv.loadEnvConfig(process.cwd());
const db = new PrismaClient();
try {
  const rows = await db.empresa.findMany({ select: { rfc: true } });
  const values = rows.filter((row) => row.rfc !== null).map((row) => row.rfc);
  const canonical = values.map((value) => value.trim().toUpperCase());
  const duplicates = canonical.length - new Set(canonical).size;
  const nonCanonical = values.filter((value, i) => value !== canonical[i]).length;
  console.log(JSON.stringify({ checkedCompanies: rows.length, duplicateRFCs: duplicates, nonCanonicalRFCs: nonCanonical }));
  if (duplicates || nonCanonical) { console.error("RFC migration requires data review; no records changed."); process.exitCode = 1; }
} catch (error) {
  console.error("RFC migration check failed.", { code: error.code ?? error.name }); process.exitCode = 1;
} finally { await db.$disconnect(); }
