// Revise the existing wireframe: actual onboarding layout + planned panel shell.
await figma.setCurrentPageAsync(await figma.getNodeByIdAsync('0:1'));
const page=figma.currentPage, section=await figma.getNodeByIdAsync('8:8');
const oldIds={ '01':'8:18','02':'8:93','03':'8:140','04':'8:220','05':'8:365','06':'8:179',A:'8:60',B:'8:295',C:'8:419',D:'8:468'};
const [primary,secondary,input]=await Promise.all(['5:463','5:466','5:403'].map(id=>figma.getNodeByIdAsync(id)));
const fonts=new Map();
for(const n of [section,primary,secondary,input])for(const t of n.findAllWithCriteria({types:['TEXT']}))for(const s of t.getStyledTextSegments(['fontName']))fonts.set(JSON.stringify(s.fontName),s.fontName);
for(const style of ['Regular','Medium','SemiBold'])fonts.set('Geist-'+style,{family:'Geist',style});
await Promise.all([...fonts.values()].map(f=>figma.loadFontAsync(f)));
const variables=await figma.variables.getLocalVariablesAsync();
const token=name=>variables.find(v=>v.variableCollectionId==='VariableCollectionId:8:2'&&v.name===name);
const paint=name=>{const v=token(name),c=Object.values(v.valuesByMode).find(c=>typeof c==='object'&&'r'in c);return figma.variables.setBoundVariableForPaint({type:'SOLID',color:{r:c.r,g:c.g,b:c.b}},'color',v);};
const created=[],mutated=[],removed=[],links=[],frames={};
const track=n=>(created.push(n.id),n);
const fill=(n,name)=>{n.fills=[paint(name)];};
const border=n=>{n.strokes=[paint('forest')];n.strokeWeight=1;};
const textStyles={};
for(const [key,size,style] of [['title',32,'SemiBold'],['heading',22,'SemiBold'],['body',16,'Regular'],['label',14,'Medium'],['caption',12,'Regular']]){
 const s=figma.createTextStyle();s.name=`SCRE / Wireframe / Geist / ${key}`;s.fontName={family:'Geist',style};s.fontSize=size;s.lineHeight={unit:'PERCENT',value:140};textStyles[key]=s;
}
function text(p,value,key='body',width,color='deep'){
 const t=track(figma.createText());t.fontName=textStyles[key].fontName;t.characters=value;t.textStyleId=textStyles[key].id;fill(t,color);p.appendChild(t);if(width){t.textAutoResize='HEIGHT';t.resize(width,t.height);}return t;
}
function stack(p,name,width,{dir='VERTICAL',gap=16,pad=0,bg=null}={}){
 const n=track(figma.createAutoLayout(dir));n.name=name;n.resize(width,40);n.primaryAxisSizingMode=dir==='VERTICAL'?'AUTO':'FIXED';n.counterAxisSizingMode=dir==='VERTICAL'?'FIXED':'AUTO';n.itemSpacing=gap;n.paddingTop=pad;n.paddingBottom=pad;n.paddingLeft=pad;n.paddingRight=pad;n.fills=[];n.clipsContent=false;p.appendChild(n);if(bg)fill(n,bg);return n;
}
function bar(p,w=220,h=10){const r=track(figma.createRectangle());r.name='Contenido esquemático';r.resize(w,h);fill(r,'green');p.appendChild(r);return r;}
function box(p,w,h,name='Contenido en baja fidelidad'){
 const b=stack(p,name,w,{gap:14,pad:20,bg:'sage'});b.resize(w,h);b.primaryAxisSizingMode='FIXED';border(b);return b;
}
function blank(p,label,width=380){const g=stack(p,label,width,{gap:8});text(g,label,'label');const b=track(figma.createRectangle());b.resize(width,44);b.name='Valor / placeholder';fill(b,'sage');border(b);g.appendChild(b);return g;}
function field(p,label,width,error){
 const n=track(input.createInstance());n.name=`Campo / ${label}`;n.setProperties({'Has Label#57:0':true,'Label#280:41':label,'Value#630:14':' ','Has Error#72:6':Boolean(error),'Error#280:44':error||'','Has Description#611:20':false});p.appendChild(n);n.resize(width,n.height);n.primaryAxisSizingMode='AUTO';n.counterAxisSizingMode='FIXED';
 for(const c of [n,...n.findAll(()=>true)]){
  if(c.type==='TEXT'){c.fontName={family:'Geist',style:'Regular'};c.fontSize=14;fill(c,'deep');}
  else if('fills'in c&&Array.isArray(c.fills)&&c.fills.length)fill(c,'sage');
  if('strokes'in c&&Array.isArray(c.strokes)&&c.strokes.length)border(c);
  if('cornerRadius'in c)c.cornerRadius=0;
 }return n;
}
function button(p,label,target,w=220,style='primary'){
 const n=track((style==='primary'?primary:secondary).createInstance());n.name=label;n.setProperties({'Label#2:0':label,'Has Icon End#4:64':false,'Has Icon Start#4:128':false});p.appendChild(n);n.resize(w,44);n.primaryAxisSizingMode='FIXED';n.counterAxisSizingMode='FIXED';n.cornerRadius=0;fill(n,style==='primary'?'deep':'sage');border(n);
 for(const t of n.findAllWithCriteria({types:['TEXT']})){t.fontName={family:'Geist',style:'Medium'};t.fontSize=14;fill(t,style==='primary'?'mint':'deep');}
 if(target)links.push({node:n,target});return n;
}
function brand(p,color='deep'){
 const r=stack(p,'Marca',200,{dir:'HORIZONTAL',gap:12});const mark=track(figma.createRectangle());mark.resize(32,38);mark.name='Símbolo / placeholder';mark.fills=[];border(mark);r.appendChild(mark);text(r,'GFW','heading',undefined,color);return r;
}
const order=['00','01','02','03','04','05','06','07','A','B','C','D','M','N','L'];
const titles={'00':'Inicio','01':'Iniciar sesión','02':'Resumen','03':'Perfil','04':'Administradores','05':'Añadir administrador','06':'Revisar administrador','07':'Administrador añadido',A:'Error de inicio de sesión',B:'Datos inválidos',C:'Error al crear administrador',D:'Acceso restringido',M:'Mapas y áreas',N:'Módulos informativos',L:'Bitácora'};
// Preserve the existing destinations; replace only their requested screen contents.
for(const id of order){
 let frame;
 if(oldIds[id]){frame=await figma.getNodeByIdAsync(oldIds[id]);for(const child of [...frame.children]){removed.push(child.id);child.remove();}mutated.push(frame.id);}
 else {frame=track(figma.createAutoLayout('VERTICAL'));section.appendChild(frame);}
 frame.name=`${id} · ${titles[id]}`;frame.visible=true;frame.opacity=1;frame.layoutMode='VERTICAL';frame.paddingTop=0;frame.paddingBottom=0;frame.paddingLeft=0;frame.paddingRight=0;frame.itemSpacing=0;frame.resize(1440,1000);frame.primaryAxisSizingMode='FIXED';frame.counterAxisSizingMode='FIXED';frame.clipsContent=true;fill(frame,'sage');border(frame);
 const i=order.indexOf(id);frame.x=48+(i%3)*1536;frame.y=112+Math.floor(i/3)*1136;frames[id]=frame;
}
// All header/notes nodes from the old draft remain hidden, outside the screens.
for(const n of section.children)if(!Object.values(frames).some(f=>f.id===n.id)){n.visible=false;mutated.push(n.id);}
section.resizeWithoutConstraints(4704,5800);mutated.push(section.id);
for(const id of order){const label=text(section,`${id} / ${titles[id]}`,'heading');label.x=frames[id].x;label.y=frames[id].y-42;}
function panel(id,active='02'){
 const frame=frames[id];frame.layoutMode='HORIZONTAL';
 const nav=stack(frame,'Barra lateral / 248 px',248,{gap:18,pad:24,bg:'deep'});nav.resize(248,1000);nav.primaryAxisSizingMode='FIXED';brand(nav,'mint');
 const logo=box(nav,200,74,'Empresa / logo o iniciales');bar(logo,120,9);
 for(const [target,label]of [['02','Resumen'],['M','Mapas y áreas'],['N','Módulos informativos'],['L','Bitácora'],['03','Perfil']]){
  const b=button(nav,label,target,200,target===active?'secondary':'primary');
  if(target===active){fill(b,'mint');for(const t of b.findAllWithCriteria({types:['TEXT']}))fill(t,'deep');}
 }
 const spacer=stack(nav,'Espacio flexible',200,{gap:0});spacer.resize(200,1);spacer.layoutSizingVertical='FILL';
 text(nav,'Cuenta','caption',undefined,'mint');bar(nav,128,8);bar(nav,166,8);button(nav,'Perfil','03',200,'secondary');
 const right=stack(frame,'Contenido principal',1192,{gap:0});right.resize(1192,1000);right.primaryAxisSizingMode='FIXED';
 const header=stack(right,'Encabezado contextual',1192,{dir:'HORIZONTAL',pad:24,gap:24});header.resize(1192,88);header.primaryAxisSizingMode='FIXED';header.counterAxisSizingMode='FIXED';header.primaryAxisAlignItems='SPACE_BETWEEN';border(header);
 text(header,['04','05','06','07','B','C','D'].includes(id)?'Perfil / Administradores':titles[id],'label',560);
 button(header,'Perfil','03',120,'secondary');button(header,'Cerrar sesión','01',160,'secondary');
 const content=stack(right,'Sección / contenido',1192,{gap:24,pad:40});text(content,titles[id],'title');return content;
}
function companyCard(p,w){const c=stack(p,'Empresa y ubicación',w,{gap:16,pad:24,bg:'sage'});border(c);text(c,'Empresa','heading');blank(c,'Razón social',w-48);blank(c,'Estado',w-48);blank(c,'Municipio',w-48);return c;}
function accountCard(p,w){const c=stack(p,'Datos del perfil',w,{gap:16,pad:24,bg:'sage'});border(c);text(c,'Cuenta','heading');blank(c,'Nombre',w-48);blank(c,'Correo',w-48);blank(c,'Rol',w-48);return c;}
function adminTable(p,success=false){
 if(success)text(p,'Administrador añadido','heading');
 const top=stack(p,'Acciones de administradores',1112,{dir:'HORIZONTAL',gap:24});button(top,'Volver al perfil','03',220,'secondary');button(top,'Añadir administrador','05',250);
 const table=stack(p,'Lista de administradores',1112,{gap:0});border(table);
 const head=stack(table,'Cabecera de tabla',1112,{dir:'HORIZONTAL',gap:24,pad:20,bg:'mint'});
 for(const [label,w]of [['Nombre',260],['Correo',370],['Rol',260]])text(head,label,'label',w);
 for(let i=0;i<(success?3:2);i++){const row=stack(table,'Fila / contenido esquemático',1112,{dir:'HORIZONTAL',gap:24,pad:20});bar(row,260,10);bar(row,370,10);bar(row,260,10);}
}
// Current public landing-page hierarchy, with marketing content represented by bars.
{
 const f=frames['00'];const header=stack(f,'Cabecera pública',1440,{dir:'HORIZONTAL',gap:24,pad:40});header.primaryAxisAlignItems='SPACE_BETWEEN';brand(header);const actions=stack(header,'Navegación pública',400,{dir:'HORIZONTAL',gap:16});button(actions,'Iniciar sesión','01',160,'secondary');button(actions,'Registrar empresa',null,220);
 const hero=stack(f,'Hero / dos columnas',1440,{dir:'HORIZONTAL',gap:64,pad:64});
 const copy=stack(hero,'Contenido principal',624,{gap:28});bar(copy,240,10);for(const w of [470,520,390])bar(copy,w,38);for(const w of [490,445])bar(copy,w,10);const cta=stack(copy,'Acciones del hero',624,{dir:'HORIZONTAL',gap:24});button(cta,'Registrar empresa',null,230);button(cta,'Iniciar sesión','01',180,'secondary');
 const visual=box(hero,624,450,'Perspectiva territorial / placeholder');text(visual,'Perspectiva territorial','label');const image=box(visual,584,330,'Visual / placeholder');bar(image,250,10);bar(image,350,10);
 const pillars=stack(f,'Pilares de la plataforma',1440,{dir:'HORIZONTAL',gap:24,pad:40});for(const title of ['Una base. Más posibilidades.','Estructura modular','Perspectiva geográfica','Seguridad desde la base']){const p=stack(pillars,title,322,{gap:16,pad:16});text(p,title,'label',290);bar(p,240,9);bar(p,195,9);}
}
// Current AuthShell proportions: 38% branding aside, 62% form region.
for(const id of ['01','A']){
 const f=frames[id];f.layoutMode='HORIZONTAL';const aside=stack(f,'AuthShell / lateral 38%',547,{gap:28,pad:56,bg:'deep'});aside.resize(547,1000);aside.primaryAxisSizingMode='FIXED';brand(aside,'mint');bar(aside,235,12);for(const w of [380,345,405])bar(aside,w,30);bar(aside,335,10);const art=box(aside,435,330,'Perspectiva territorial / placeholder');bar(art,220,10);text(aside,'Seguridad por diseño','label',undefined,'mint');
 const main=stack(f,'AuthShell / formulario 62%',893,{gap:48,pad:48});const top=stack(main,'Navegación de acceso',797,{dir:'HORIZONTAL',gap:36});button(top,'Volver al inicio','00',200,'secondary');button(top,'Registra tu empresa',null,220,'secondary');
 const center=stack(main,'Formulario / ancho 430',797,{gap:0,pad:0});center.counterAxisAlignItems='CENTER';const form=stack(center,'Iniciar sesión',430,{gap:22});text(form,'Iniciar sesión','title');if(id==='A')text(form,'! Correo o contraseña incorrectos','label',430);
 field(form,'Correo del administrador',430);field(form,'Contraseña',430);button(form,'Iniciar sesión','02',430);text(form,'Tu acceso es personal','caption');
}
{
 const c=panel('02');text(c,'Mapas, módulos y actividad de ejemplo','caption');
 const metrics=stack(c,'Tres indicadores',1112,{dir:'HORIZONTAL',gap:24});for(const label of ['Mapas','Áreas','Módulos']){const card=stack(metrics,label,354,{gap:16,pad:24});border(card);text(card,label,'label');bar(card,86,30);}
 const row=stack(c,'Mapa destacado y actividad reciente',1112,{dir:'HORIZONTAL',gap:24});const featured=stack(row,'Mapa destacado',672,{gap:20,pad:24});border(featured);text(featured,'Mapa destacado','heading');box(featured,624,200,'Recinto / placeholder');button(featured,'Ver mapas','M',220);
 const recent=stack(row,'Últimas actividades',416,{gap:24,pad:24});border(recent);text(recent,'Últimas actividades','heading');for(let i=0;i<3;i++){bar(recent,310,10);bar(recent,235,8);}button(recent,'Consultar bitácora','L',250,'secondary');button(c,'Explorar módulos','N',240,'secondary');
}
{
 const c=panel('03','03');text(c,'Empresa y cuenta','heading');const row=stack(c,'Datos de empresa y cuenta',1112,{dir:'HORIZONTAL',gap:24});companyCard(row,544);accountCard(row,544);
 const manage=stack(c,'Administradores / acceso desde el perfil',1112,{dir:'HORIZONTAL',gap:32,pad:24});border(manage);text(manage,'Administradores','heading',620);button(manage,'Gestionar administradores','04',360);
}
for(const id of ['04','07'])adminTable(panel(id,'03'),id==='07');
for(const id of ['05','B']){
 const c=panel(id,'03');text(c,'Perfil / Administradores / Alta','caption');if(id==='B')text(c,'! Revisa los campos señalados','label');
 const form=stack(c,'Formulario de administrador',880,{gap:22,pad:28});border(form);field(form,'Nombre completo',824,id==='B'?'Nombre requerido':null);field(form,'Correo electrónico',824,id==='B'?'Correo ya registrado':null);
 const passwords=stack(form,'Contraseñas',824,{dir:'HORIZONTAL',gap:24});field(passwords,'Contraseña',400);field(passwords,'Confirmar contraseña',400);
 const actions=stack(form,'Acciones',824,{dir:'HORIZONTAL',gap:24});button(actions,'Cancelar','04',180,'secondary');button(actions,'Revisar datos','06',240);
}
for(const id of ['06','C']){
 const c=panel(id,'03');text(c,'Perfil / Administradores / Confirmación','caption');if(id==='C')text(c,'! No se pudo crear el administrador','label');
 const summary=stack(c,'Datos de confirmación',880,{gap:24,pad:28});border(summary);for(const label of ['Nombre completo','Correo electrónico','Empresa','Rol'])blank(summary,label,824);
 const actions=stack(c,'Acciones de confirmación',1112,{dir:'HORIZONTAL',gap:24});button(actions,'Volver a editar','05',220,'secondary');button(actions,id==='C'?'Reintentar':'Crear administrador','07',270);
}
{
 const c=panel('D','03');text(c,'! Solo el encargado puede añadir administradores','heading',1000);button(c,'Volver al perfil','03',250,'secondary');
}
{
 const c=panel('M','M');text(c,'Esquema de ejemplo','caption');field(c,'Seleccionar mapa',600);
 const row=stack(c,'Recinto y detalle de área',1112,{dir:'HORIZONTAL',gap:24});const map=box(row,700,400,'Recinto / áreas en baja fidelidad');const grid=stack(map,'Áreas',660,{dir:'HORIZONTAL',gap:20});box(grid,300,240,'Área / placeholder');box(grid,300,240,'Área / placeholder');
 const detail=stack(row,'Detalle de área',388,{gap:20,pad:24});border(detail);text(detail,'Área seleccionada','heading',340);blank(detail,'Nombre',340);blank(detail,'Módulos vinculados',340);
}
{
 const c=panel('N','N');const filters=stack(c,'Buscar y filtrar módulos',1112,{dir:'HORIZONTAL',gap:24});field(filters,'Buscar por título',650);field(filters,'Estado',438);const tabs=stack(c,'Estados de módulos',1112,{dir:'HORIZONTAL',gap:16});for(const label of ['Todos','Borrador','Publicado'])button(tabs,label,null,170,'secondary');
 const cards=stack(c,'Resultados de módulos',1112,{dir:'HORIZONTAL',gap:24});for(let i=0;i<3;i++){const card=stack(cards,'Módulo / placeholder',354,{gap:20,pad:24});border(card);bar(card,240,14);bar(card,280,9);bar(card,210,9);text(card,'Áreas vinculadas','label');bar(card,260,9);}
}
{
 const c=panel('L','L');text(c,'Registros de ejemplo / solo lectura','caption');const filters=stack(c,'Filtrar bitácora',1112,{dir:'HORIZONTAL',gap:24});field(filters,'Buscar entidad',650);field(filters,'Acción',438);
 const table=stack(c,'Tabla de bitácora',1112,{gap:0});border(table);const head=stack(table,'Cabecera',1112,{dir:'HORIZONTAL',gap:20,pad:20,bg:'mint'});for(const label of ['Actor','Acción','Entidad','Fecha y hora'])text(head,label,'label',248);
 for(let i=0;i<4;i++){const r=stack(table,'Registro / placeholder',1112,{dir:'HORIZONTAL',gap:20,pad:20});for(let j=0;j<4;j++)bar(r,248,10);}
}
const actualLinks=[];
for(const l of links){let p=l.node,self=false;while(p){if(p.id===frames[l.target].id)self=true;p=p.parent;}if(self)continue;await l.node.setReactionsAsync([{trigger:{type:'ON_CLICK'},actions:[{type:'NODE',destinationId:frames[l.target].id,navigation:'NAVIGATE',transition:null}]}]);actualLinks.push({sourceId:l.node.id,targetId:frames[l.target].id});}
page.flowStartingPoints=[{nodeId:frames['00'].id,name:'Inicio → Acceso → Perfil → Alta de administrador'},...['A','B','C','D'].map(id=>({nodeId:frames[id].id,name:titles[id]}))];
const all=section.findAll(()=>true),counts={};for(const n of all)counts[n.type]=(counts[n.type]||0)+1;
const imageNodes=all.filter(n=>'fills'in n&&Array.isArray(n.fills)&&n.fills.some(p=>p.type==='IMAGE')).map(n=>({id:n.id,name:n.name,type:n.type,width:n.width,height:n.height}));
const renderedFonts=[...new Set(all.filter(n=>n.type==='TEXT'&&n.visible&&n.opacity>0).flatMap(t=>t.getStyledTextSegments(['fontName']).map(s=>s.fontName.family)))];
// Old hidden notes may still use Inter; all screen text must match the real app.
const screenFonts=[...new Set(Object.values(frames).flatMap(f=>f.findAllWithCriteria({types:['TEXT']}).flatMap(t=>t.getStyledTextSegments(['fontName']).map(s=>s.fontName.family))))];
if(screenFonts.some(f=>f!=='Geist'))throw new Error('Screen font mismatch: '+screenFonts.join(','));
figma.viewport.scrollAndZoomIntoView([section]);
return {createdNodeIds:created,mutatedNodeIds:[...new Set(mutated)],removedNodeIds:removed,sectionId:section.id,screens:Object.fromEntries(Object.entries(frames).map(([id,n])=>[id,{id:n.id,name:n.name,width:n.width,height:n.height}])),links:actualLinks,descendantCounts:counts,imageNodes,screenFonts,textStyleIds:Object.values(textStyles).map(s=>s.id)};
