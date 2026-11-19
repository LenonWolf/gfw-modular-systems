// Executed in the Figma Plugin API context, not in the application.
await figma.setCurrentPageAsync(await figma.getNodeByIdAsync('0:1'));
const page = figma.currentPage;
if (page.children.some(n => n.name === 'SCRE / Wireframes / Alta de administradores')) throw new Error('Existing wireframes found; inspect before retrying.');
const [wrapper, primary, secondary, input] = await Promise.all(['5:535','5:463','5:466','5:403'].map(id=>figma.getNodeByIdAsync(id)));
const fonts = new Map();
for (const component of [primary,secondary,input]) for(const node of component.findAllWithCriteria({types:['TEXT']})) {
  for(const segment of node.getStyledTextSegments(['fontName'])) fonts.set(JSON.stringify(segment.fontName),segment.fontName);
}
fonts.set('regular',{family:'Inter',style:'Regular'}); fonts.set('semibold',{family:'Inter',style:'Semi Bold'});
await Promise.all([...fonts.values()].map(font=>figma.loadFontAsync(font)));
const created=[], mutated=[wrapper.id], frames={}, links=[], notes=[];
const track=node=>(created.push(node.id),node);
// Collection helper follows figma-generate-library/scripts/createVariableCollection.js.
const collection=figma.variables.createVariableCollection('SCRE / Wireframe');
collection.renameMode(collection.defaultModeId,'Marca');
const rgb=hex=>({r:parseInt(hex.slice(1,3),16)/255,g:parseInt(hex.slice(3,5),16)/255,b:parseInt(hex.slice(5,7),16)/255});
const vars={};
for(const [name,hex] of Object.entries({mint:'#A4F4CF',sage:'#A9C2B6',green:'#688F7D',forest:'#315C48',deep:'#113323'})) {
 const v=figma.variables.createVariable(name,collection,'COLOR');v.scopes=['FRAME_FILL','SHAPE_FILL','TEXT_FILL','STROKE_COLOR'];v.setValueForMode(collection.defaultModeId,rgb(hex));v.setVariableCodeSyntax('WEB',`var(--${name})`);vars[name]=v;
}
const paint=name=>figma.variables.setBoundVariableForPaint({type:'SOLID',color:rgb('#113323')},'color',vars[name]);
const fill=(node,name)=>{node.fills=[paint(name)];};
const stroke=node=>{node.strokes=[paint('forest')];node.strokeWeight=1;};
const section=track(figma.createSection());section.name='SCRE / Wireframes / Alta de administradores';section.x=600;section.y=500;section.resizeWithoutConstraints(2760,4040);fill(section,'sage');
section.appendChild(wrapper);wrapper.x=40;wrapper.y=40;wrapper.resize(2680,100);wrapper.itemSpacing=12;wrapper.paddingTop=16;wrapper.paddingBottom=16;wrapper.paddingLeft=16;wrapper.paddingRight=16;fill(wrapper,'sage');
const styles={};
for(const [key,size,style] of [['title',28,'Semi Bold'],['heading',22,'Semi Bold'],['body',16,'Regular'],['caption',13,'Regular']]) {
 const st=figma.createTextStyle();st.name=`SCRE / Wireframe / ${key}`;st.fontName={family:'Inter',style};st.fontSize=size;st.lineHeight={unit:'PERCENT',value:140};styles[key]=st;
}
function txt(parent,value,key='body',color='deep',width) {
 const t=track(figma.createText());t.fontName=styles[key].fontName;t.characters=value;t.textStyleId=styles[key].id;fill(t,color);parent.appendChild(t);
 if(width){t.textAutoResize='HEIGHT';t.resize(width,t.height);}return t;
}
function stack(parent,name,width,gap=16,padding=0,direction='VERTICAL',bg=null) {
 const n=track(figma.createAutoLayout(direction));n.name=name;n.resize(width,40);n.primaryAxisSizingMode=direction==='HORIZONTAL'?'FIXED':'AUTO';n.counterAxisSizingMode=direction==='HORIZONTAL'?'AUTO':'FIXED';n.itemSpacing=gap;n.paddingTop=padding;n.paddingBottom=padding;n.paddingLeft=padding;n.paddingRight=padding;n.fills=[];parent.appendChild(n);if(bg)fill(n,bg);return n;
}
function recolorInstance(n,background) {
 for(const c of [n,...n.findAll(()=>true)]) {
  if(c.type==='TEXT')fill(c,'deep');
  else if('fills' in c && Array.isArray(c.fills) && c.fills.length)fill(c,background);
  if('strokes' in c && Array.isArray(c.strokes) && c.strokes.length)stroke(c);
  if('cornerRadius' in c)c.cornerRadius=0;
 }
}
function btn(parent,label,destination,primaryStyle=true,width=250) {
 const n=track((primaryStyle?primary:secondary).createInstance());n.name=label;n.setProperties({'Label#2:0':label,'Has Icon End#4:64':false,'Has Icon Start#4:128':false});parent.appendChild(n);
 n.resize(width,44);n.primaryAxisSizingMode='FIXED';n.counterAxisSizingMode='FIXED';n.cornerRadius=0;fill(n,primaryStyle?'deep':'sage');stroke(n);
 for(const t of n.findAllWithCriteria({types:['TEXT']})){fill(t,primaryStyle?'mint':'deep');t.fontSize=14;}
 if(destination)links.push({node:n,target:destination});return n;
}
function field(parent,label,value,error=null,width=536) {
 const n=track(input.createInstance());n.name=`Campo / ${label}`;n.setProperties({'Has Label#57:0':true,'Has Error#72:6':Boolean(error),'Label#280:41':label,'Error#280:44':error||'','Has Description#611:20':false,'Value#630:14':value});parent.appendChild(n);n.resize(width,n.height);n.primaryAxisSizingMode='AUTO';n.counterAxisSizingMode='FIXED';recolorInstance(n,'mint');return n;
}
function screen(id,title,subtitle,login=false,user='Ana / Encargada') {
 const index=['01','02','03','04','05','06','A','B','C','D'].indexOf(id);const x=40+(index%3)*904;const y=280+Math.floor(index/3)*920;
 const name=txt(section,`${id} / ${title}`,'heading','deep',840);name.x=x;name.y=y-46;
 const frame=stack(section,`${id} · ${title}`,840,0,0,'VERTICAL','sage');frame.resize(840,760);frame.primaryAxisSizingMode='FIXED';frame.x=x;frame.y=y;frame.clipsContent=true;stroke(frame);frames[id]=frame;
 const header=stack(frame,'Cabecera',840,24,20,'HORIZONTAL','mint');header.resize(840,64);header.primaryAxisSizingMode='FIXED';header.counterAxisSizingMode='FIXED';txt(header,'SCRE / Empresa Ejemplo','body');txt(header,user,'caption');
 const row=stack(frame,'Contenido',840,0,0,'HORIZONTAL');row.resize(840,650);row.primaryAxisSizingMode='FIXED';row.counterAxisSizingMode='FIXED';
 const nav=stack(row,login?'Marca':'Navegación',200,16,20,'VERTICAL',login?'deep':'mint');nav.resize(200,650);nav.primaryAxisSizingMode='FIXED';
 if(login){txt(nav,'Tu empresa.\nTu territorio.','heading','mint',160);txt(nav,'[Ilustración]','caption','mint',160);}
 else {btn(nav,'Inicio','02',false,160);btn(nav,'Administradores',id==='D'?'D':'03',id!=='02'&&id!=='D',160);btn(nav,'Cerrar sesión','01',false,160);}
 const body=stack(row,'Área principal',640,18,28);body.resize(640,650);body.primaryAxisSizingMode='FIXED';txt(body,title,'title','deep',584);txt(body,subtitle,'body','deep',584);
 const foot=stack(frame,'Pie',840,0,14);txt(foot,'EMPRESA EJEMPLO · Wireframe académico · Datos ficticios','caption');
 return body;
}
txt(wrapper,'SCRE · Añadir administradores','title');
txt(wrapper,'Baja fidelidad / Flujo confirmado: el encargado crea la cuenta con nombre, correo y contraseña.','body');
txt(wrapper,'Recorrido: 01 → 02 → 03 → 04 → 05 → 06. Los escenarios A–D permiten revisar errores y permisos.','body');
txt(wrapper,'Prototipo demostrativo: los botones navegan; los campos no crean cuentas ni validan datos reales.','caption');
for(const id of ['01','A']) {
 const b=screen(id,'Iniciar sesión','Accede con tu cuenta de administrador.',true);
 if(id==='A')txt(b,'! No pudimos iniciar sesión. Revisa tu correo y contraseña.','body','deep',584);
 field(b,'Correo del administrador','ana@empresa.example');field(b,'Contraseña','••••••••••••');btn(b,'Iniciar sesión','02',true,536);
 if(id==='01')btn(b,'Simular credenciales incorrectas','A',false,300);
}
{
 const b=screen('02','Bienvenida, Ana','Administra la información de tu empresa.');
 const card=stack(b,'Empresa',584,14,20,'VERTICAL','mint');txt(card,'Empresa Ejemplo','heading');txt(card,'Morelia, Michoacán');
 txt(b,'Administradores','heading');txt(b,'Gestiona quién administra esta empresa.','body','deep',584);btn(b,'Ver administradores','03');btn(b,'Simular usuario sin permiso','D',false,300);
}
for(const id of ['03','06']) {
 const b=screen(id,'Administradores','Cuentas vinculadas a Empresa Ejemplo.');btn(b,'Añadir administrador','04');
 if(id==='06')txt(b,'✓ Administrador creado: Luis Pérez.','heading','deep',584);
 const table=stack(b,'Listado de administradores',584,18,20,'VERTICAL','mint');txt(table,'Nombre / correo                           Rol','body');
 txt(table,'Ana López / ana@empresa.example\nEncargada de empresa','body','deep',544);
 if(id==='06')txt(table,'Luis Pérez / luis@empresa.example\nAdministrador de empresa','body','deep',544);
}
for(const id of ['04','B']) {
 const b=screen(id,'Añadir administrador','1. Datos de cuenta → 2. Revisar y confirmar');b.itemSpacing=12;
 txt(b,'Empresa Ejemplo / Rol: Administrador','caption');
 if(id==='B')txt(b,'! Corrige los campos señalados.','body');
 field(b,'Nombre completo *',id==='B'?'':'Luis Pérez',id==='B'?'Escribe el nombre completo.':null,584);
 field(b,'Correo electrónico *',id==='B'?'ana@empresa.example':'luis@empresa.example',id==='B'?'Este correo ya está registrado. Usa otro.':null,584);
 const passwords=stack(b,'Contraseñas',584,16,0,'HORIZONTAL');field(passwords,'Contraseña *','••••••••••••',null,284);field(passwords,'Confirmar contraseña *','••••••••••••',null,284);
 const actions=stack(b,'Acciones',584,16,0,'HORIZONTAL');btn(actions,'Cancelar','03',false,160);btn(actions,'Revisar datos','05',true,244);
 if(id==='04')btn(b,'Simular datos inválidos','B',false,280);
}
for(const id of ['05','C']) {
 const b=screen(id,'Revisar administrador','2. Confirma los datos antes de crear la cuenta.');
 const summary=stack(b,'Resumen',584,16,20,'VERTICAL','mint');
 for(const value of ['Nombre: Luis Pérez','Correo: luis@empresa.example','Empresa: Empresa Ejemplo','Rol: Administrador de empresa'])txt(summary,value,'body','deep',544);
 if(id==='C')txt(b,'! No se pudo crear la cuenta. Inténtalo de nuevo.','body','deep',584);
 const actions=stack(b,'Acciones',584,16,0,'HORIZONTAL');btn(actions,'Volver a editar','04',false,200);btn(actions,id==='C'?'Reintentar':'Crear administrador','06',true,260);
 if(id==='05')btn(b,'Simular error al guardar','C',false,290);
}
{
 const b=screen('D','Acceso restringido','Tu cuenta no puede añadir administradores.',false,'Luis / Administrador');
 txt(b,'Esta acción requiere permiso del encargado.','heading','deep',584);txt(b,'Solicita ayuda al encargado de tu empresa.','body','deep',584);btn(b,'Volver al inicio','02');
}
const activeLinks=[];
for(const l of links){
 let ancestor=l.node.parent, self=false;
 while(ancestor){if(ancestor.id===frames[l.target].id){self=true;break;}ancestor=ancestor.parent;}
 if(self)continue;
 await l.node.setReactionsAsync([{trigger:{type:'ON_CLICK'},actions:[{type:'NODE',destinationId:frames[l.target].id,navigation:'NAVIGATE',transition:null}]}]);activeLinks.push(l);
}
page.flowStartingPoints=[{nodeId:frames['01'].id,name:'Alta de administradores / Inicio'}];
const note=stack(section,'Notas del flujo',1680,18,28,'VERTICAL','mint');note.x=944;note.y=3040;
for(const value of ['DECISIONES DEL FLUJO','El encargado crea la cuenta directamente; no se envían invitaciones.','El rol queda limitado a Administrador de empresa; la empresa se toma de la sesión.','La contraseña se oculta en la revisión y nunca aparece en el listado.','En implementación: botón «Creando…» deshabilitado; errores anunciados y datos conservados.','Cancelar con cambios requiere confirmar el descarte.','Los botones «Simular…» son controles de demostración para recorrer los escenarios alternos.'])txt(note,value,'body','deep',1624);
const descendants=section.findAll(()=>true), counts={};for(const n of descendants)counts[n.type]=(counts[n.type]||0)+1;
const imageNodes=descendants.filter(n=>'fills' in n&&Array.isArray(n.fills)&&n.fills.some(p=>p.type==='IMAGE')).map(n=>({id:n.id,name:n.name,type:n.type,width:n.width,height:n.height}));
const textFonts=[...new Set(descendants.filter(n=>n.type==='TEXT').flatMap(n=>n.getStyledTextSegments(['fontName']).map(s=>s.fontName.family)))];
if(textFonts.some(f=>f!=='Inter'))throw new Error('Unexpected font: '+textFonts.join(','));
figma.viewport.scrollAndZoomIntoView([section]);
return {createdNodeIds:created,mutatedNodeIds:mutated,variableCollectionId:collection.id,variableIds:Object.values(vars).map(v=>v.id),textStyleIds:Object.values(styles).map(s=>s.id),sectionId:section.id,wrapperId:wrapper.id,screens:Object.fromEntries(Object.entries(frames).map(([id,n])=>[id,{id:n.id,name:n.name,width:n.width,height:n.height,parentId:n.parent.id}])),links:activeLinks.map(l=>({id:l.node.id,target:frames[l.target].id})),descendantCounts:counts,imageNodes,textFonts};
