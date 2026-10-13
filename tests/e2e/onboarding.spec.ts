import { test, expect, type Page } from "@playwright/test";

async function company(page: Page) {
  await page.locator("#razonSocial").fill("Empresa de prueba");
  await page.locator("#correoEmp").fill("demo@example.com");
  await page.locator("#rfc").fill("ABC200101AB1");
  await page.locator("#giro").fill("Consultoría");
  await page.locator("#estadoEmp").selectOption("16");
  await page.locator("#municipioEmp").selectOption("16053");
}
async function admin(page: Page) {
  await page.locator("#nombreAdmin").fill("María Ejemplo");
  await page.locator("#correoAdmin").fill("demo@example.com");
  await page.locator("#contraseniaAdmin").fill("Una frase ficticia 2026!");
  await page.locator("#confirmarContrasenia").fill("Una frase ficticia 2026!");
}
async function png(page: Page, width = 20, height = 20, format = "image/png") {
  const data = await page.evaluate(({width,height,format}) => {
    const canvas = document.createElement("canvas"); canvas.width=width; canvas.height=height;
    const ctx = canvas.getContext("2d")!; ctx.fillStyle="#315c48"; ctx.fillRect(0,0,width,height);
    return canvas.toDataURL(format).split(",")[1];
  }, { width,height,format });
  return Buffer.from(data,"base64");
}

test("navigation, required errors, registration and login without persistence", async ({ page }) => {
  const transmitted: string[]=[];
  page.on("request", (r) => { const data=r.url()+(r.postData()??""); if (/demo%40|demo@example|Una.frase.ficticia/.test(data)) transmitted.push(data); });
  await page.goto("/");
  await page.getByRole("link",{name:"Registrar empresa"}).first().click();
  await page.getByRole("button",{name:"Continuar"}).click();
  await expect(page.locator("#razonSocial")).toBeFocused();
  await expect(page.locator(".error-summary")).toBeVisible();
  await company(page);
  await page.getByRole("button",{name:"Continuar"}).click();
  await expect(page.locator("#nombreAdmin")).toBeFocused();
  await page.getByRole("button",{name:"Atrás"}).click();
  await expect(page.locator("#razonSocial")).toHaveValue("Empresa de prueba");
  await page.getByRole("button",{name:"Continuar"}).click();
  await admin(page);
  await page.getByRole("button",{name:"Validar registro"}).click();
  await expect(page.getByRole("status")).toContainText("no se ha creado");
  await expect(page.locator("#contraseniaAdmin")).toHaveValue("");
  await page.getByRole("link",{name:"Inicia sesión",exact:true}).click();
  await expect(page).toHaveURL("/log-in");
  await expect(page.getByRole("heading", { name: "Iniciar sesión." })).toBeVisible();
  await page.locator("#correoAdmin").fill("demo@example.com");
  await page.locator("#contraseniaAdmin").fill("x");
  await page.getByRole("button",{name:"Mostrar contraseña",exact:true}).click();
  await expect(page.locator("#contraseniaAdmin")).toHaveAttribute("type","text");
  await page.getByRole("button",{name:"Validar acceso"}).click();
  await expect(page.getByRole("status")).toContainText("no verifica credenciales");
  expect(transmitted).toEqual([]);
  expect(await page.evaluate(() => ({ local:localStorage.length, session:sessionStorage.length }))).toEqual({local:0,session:0});
  await page.getByRole("link",{name:"Volver al inicio"}).click();
  await expect(page).toHaveURL("/");
});

test("state dependency and password mismatch", async ({ page }) => {
  await page.goto("/sign-up"); await company(page);
  await page.locator("#estadoEmp").selectOption("01");
  await expect(page.locator("#municipioEmp")).toHaveValue("");
  await page.getByRole("button",{name:"Continuar"}).click();
  await expect(page.locator("#municipioEmp")).toHaveAttribute("aria-invalid","true");
  await company(page); await page.getByRole("button",{name:"Continuar"}).click(); await admin(page);
  await page.locator("#confirmarContrasenia").fill("no coincide");
  await page.getByRole("button",{name:"Validar registro"}).click();
  await expect(page.locator("#confirmarContrasenia-error")).toContainText("no coinciden");
  await expect(page.getByRole("status")).toHaveCount(0);
});

test("registration strength meter follows typing and login gives clear guidance", async ({ page }) => {
  await page.goto("/log-in");
  await page.getByRole("button", { name: "Validar acceso" }).click();
  await expect(page.locator("#correoAdmin-error")).toContainText("Ingresa el correo de tu cuenta.");
  await expect(page.locator("#contraseniaAdmin-error")).toContainText("Ingresa tu contraseña para continuar.");
  await page.locator("#correoAdmin").fill("invalid");
  await expect(page.locator("#correoAdmin-error")).toContainText("nombre@empresa.com");
  await page.goto("/sign-up"); await company(page);
  await page.getByRole("button", { name: "Continuar" }).click();
  const meter = page.getByRole("meter", { name: "Fortaleza de la contraseña" });
  await expect(meter).toHaveAttribute("aria-valuenow", "0");
  await page.locator("#contraseniaAdmin").fill("una frase larga");
  await expect(meter).toHaveAttribute("aria-valuenow", "1");
  await page.locator("#contraseniaAdmin").fill("Una frase larga");
  await expect(meter).toHaveAttribute("aria-valuenow", "2");
  await page.locator("#contraseniaAdmin").fill("Una frase larga 1");
  await expect(meter).toHaveAttribute("aria-valuenow", "3");
  await page.locator("#contraseniaAdmin").fill("Una frase larga 1!");
  await expect(meter).toHaveAttribute("aria-valuenow", "4");
  await expect(meter).toHaveAttribute("aria-valuetext", /Fuerte/);
  await page.locator("#contraseniaAdmin").fill("");
  await expect(meter).toHaveAttribute("aria-valuenow", "0");
});

test("untrusted text remains inert and repeated submission cannot reuse cleared passwords", async ({ page }) => {
  await page.goto("/sign-up"); await company(page);
  await page.locator("#razonSocial").fill('<img src=x onerror="window.untrusted=true">');
  await page.getByRole("button",{name:"Continuar"}).click(); await admin(page);
  await page.getByRole("button",{name:"Validar registro"}).click();
  await expect(page.getByRole("status")).toContainText("Datos validados");
  expect(await page.evaluate(()=>Reflect.get(window,"untrusted"))).toBeUndefined();
  await page.getByRole("button",{name:"Validar registro"}).click();
  await expect(page.getByRole("status")).toHaveCount(0);
  await expect(page.locator("#contraseniaAdmin")).toHaveAttribute("aria-invalid","true");
});

test("logo decoding, rejection, remove and complete registration with logo", async ({ page }) => {
  await page.goto("/sign-up"); await company(page);
  const buffer = await png(page);
  const file = page.locator("#logo");
  await file.setInputFiles({name:"logo.png",mimeType:"image/png",buffer});
  await expect(page.getByAltText("Vista previa del logo")).toBeVisible();
  await file.setInputFiles({name:"false.png",mimeType:"image/png",buffer:Buffer.from("<script>window.bad=true</script>")});
  await expect(page.locator("#logo-error")).toBeVisible();
  await expect(page.getByAltText("Vista previa del logo")).toHaveCount(0);
  await page.getByRole("button",{name:"Continuar"}).click();
  await expect(page.locator("#razonSocial")).toBeVisible();
  await page.getByRole("button",{name:"Quitar"}).click();
  await expect(page.locator("#logo-error")).toHaveCount(0);
  // Correct signature alone must not pass decoding.
  await file.setInputFiles({name:"broken.png",mimeType:"image/png",buffer:Buffer.from([137,80,78,71,13,10,26,10,0])});
  await expect(page.locator("#logo-error")).toContainText("No se pudo leer");
  await file.setInputFiles({name:"logo.png",mimeType:"image/png",buffer});
  await expect(page.getByAltText("Vista previa del logo")).toBeVisible();
  await page.getByRole("button",{name:"Continuar"}).click(); await admin(page);
  await page.getByRole("button",{name:"Validar registro"}).click();
  await expect(page.getByRole("status")).toContainText("Datos validados");
});

test("file limits and competing selections", async ({ page }) => {
  await page.goto("/sign-up");
  const file=page.locator("#logo");
  await file.setInputFiles({name:"empty.png",mimeType:"image/png",buffer:Buffer.alloc(0)});
  await expect(page.locator("#logo-error")).toContainText("2 MiB");
  await file.setInputFiles({name:"large.png",mimeType:"image/png",buffer:Buffer.alloc(2097153)});
  await expect(page.locator("#logo-error")).toContainText("2 MiB");
  await file.setInputFiles({name:"wide.png",mimeType:"image/png",buffer:await png(page,4097,1)});
  await expect(page.locator("#logo-error")).toContainText("4096");
  const valid=await png(page);
  await page.evaluate(() => { window.createImageBitmap = new Proxy(window.createImageBitmap, { apply(target, receiver, args) { return new Promise((resolve, reject) => setTimeout(() => Reflect.apply(target, receiver, args).then(resolve, reject), 150)); } }); });
  await file.setInputFiles({name:"first.png",mimeType:"image/png",buffer:valid});
  await file.setInputFiles({name:"second.png",mimeType:"image/png",buffer:valid});
  await expect(page.locator(".logo-upload strong")).toHaveText("second.png");
  await page.getByRole("button",{name:"Quitar"}).click();
  await expect(page.getByAltText("Vista previa del logo")).toHaveCount(0);
});

test("no JavaScript means no native submission", async ({ browser }) => {
  const context=await browser.newContext({javaScriptEnabled:false}); const page=await context.newPage();
  await page.goto("http://127.0.0.1:3000/log-in");
  await expect(page.locator("#correoAdmin")).toBeDisabled();
  await expect(page.getByRole("button",{name:"Validar acceso"})).toBeDisabled();
  expect(await page.locator("body").innerText()).toContain("Activa JavaScript para validar"); await context.close();
});

test("responsive pages, no excess scroll and saved previews", async ({ page }) => {
  for (const width of [320,375,768,1440]) {
    await page.setViewportSize({width,height:900});
    for (const route of ["/","/log-in","/sign-up"]) {
      await page.goto(route); await expect(page.locator("h1")).toBeVisible();
      await page.emulateMedia({reducedMotion:"reduce"});
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
      if(route!=="/") {
        const gap=await page.evaluate(()=> {const a=document.querySelector(".form-container")!.getBoundingClientRect(); const b=document.querySelector(".auth-footer")!.getBoundingClientRect();return b.top-a.bottom;});
        expect(gap).toBeLessThan(35);
        if(route==="/log-in") expect(await page.evaluate(()=>document.documentElement.scrollHeight)).toBeLessThanOrEqual(905);
      }
      if(width===375 || width===1440) await page.screenshot({path:`test-results/previews/${route.replaceAll("/","")||"welcome"}-${width}.png`,fullPage:true});
    }
  }
  await page.setViewportSize({width:1440,height:900}); await page.goto("/sign-up");
  await page.evaluate(()=>{document.documentElement.style.zoom="2";});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
});

test("brand contrast, focus, dark preference and touch controls", async ({ page }) => {
  await page.emulateMedia({colorScheme:"dark",reducedMotion:"reduce"});
  await page.goto("/log-in");
  await page.getByRole("button",{name:"Validar acceso"}).click();
  await expect(page.locator("#correoAdmin")).toBeFocused();
  const checks=await page.evaluate(()=>{
    const rgb=(color:string)=>color.match(/[\d.]+/g)!.slice(0,3).map(Number);
    const light=(color:string)=>{const c=rgb(color).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;});return c[0]*.2126+c[1]*.7152+c[2]*.0722;};
    const ratio=(a:string,b:string)=>(Math.max(light(a),light(b))+.05)/(Math.min(light(a),light(b))+.05);
    const body=getComputedStyle(document.body).backgroundColor;
    const label=getComputedStyle(document.querySelector('label')!);
    const error=getComputedStyle(document.querySelector('.field-error')!);
    const button=getComputedStyle(document.querySelector('.submit-button')!);
    return {body,ratios:[ratio(label.color,body),ratio(error.color,body),ratio(button.color,button.backgroundColor)],heights:Array.from(document.querySelectorAll('input,button')).filter(e=>e.getBoundingClientRect().width>0 && !e.closest('nextjs-portal')).map(e=>e.getBoundingClientRect().height), animation:getComputedStyle(document.querySelector('.terrain-route')!).animationName,outline:getComputedStyle(document.activeElement!).outlineStyle};
  });
  expect(checks.body).toBe("rgb(169, 194, 182)");
  for(const ratio of checks.ratios) expect(ratio).toBeGreaterThanOrEqual(4.5);
  for(const height of checks.heights) expect(height).toBeGreaterThanOrEqual(44);
  expect(checks.animation).toBe("none"); expect(checks.outline).not.toBe("none");
});
