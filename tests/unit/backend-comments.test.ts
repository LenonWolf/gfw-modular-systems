import { expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
it("preserves every original backend comment",()=>{
  for (const file of ["src/lib/auth.ts","src/lib/errors.ts","src/lib/validators/auth.ts","src/app/api/auth/registro/route.ts"]) {
    const before=execFileSync("git",["show",`HEAD:${file}`],{encoding:"utf8"});const after=readFileSync(file,"utf8");
    for(const comment of before.match(/\/\/[^\r\n]*/g)??[])expect(after).toContain(comment);
  }
});
