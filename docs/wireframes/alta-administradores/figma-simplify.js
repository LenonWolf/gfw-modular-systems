// Simplify the existing Figma wireframe in place; keep prototype destinations.
await figma.setCurrentPageAsync(await figma.getNodeByIdAsync('0:1'));
const root=await figma.getNodeByIdAsync('8:8');
const screenIds=['8:18','8:93','8:140','8:220','8:365','8:179','8:60','8:295','8:419','8:468'];
const screens=await Promise.all(screenIds.map(id=>figma.getNodeByIdAsync(id)));
const texts=root.findAllWithCriteria({types:['TEXT']});
const fonts=new Map();
for(const t of texts)for(const s of t.getStyledTextSegments(['fontName']))fonts.set(JSON.stringify(s.fontName),s.fontName);
await Promise.all([...fonts.values()].map(font=>figma.loadFontAsync(font)));
const created=[],mutated=[];
const variables=await figma.variables.getLocalVariablesAsync();
const color=name=>{
 const v=variables.find(v=>v.name===name&&v.variableCollectionId==='VariableCollectionId:8:2');
 const value=Object.values(v.valuesByMode).find(value=>typeof value==='object'&&'r' in value);
 return figma.variables.setBoundVariableForPaint({type:'SOLID',color:{r:value.r,g:value.g,b:value.b}},'color',v);
};
// Remove headings and explanatory notes from the design surface.
for(const node of root.children)if(!screenIds.includes(node.id)){node.visible=false;mutated.push(node.id);}
for(const screen of screens){
 const all=screen.findAll(()=>true);
 const entries=all.filter(n=>n.type==='TEXT').map(t=>({node:t,x:t.absoluteTransform[0][2]-screen.absoluteTransform[0][2],y:t.absoluteTransform[1][2]-screen.absoluteTransform[1][2],width:t.width,height:t.height,fontSize:typeof t.fontSize==='number'?t.fontSize:16}));
 for(const n of [screen,...all]){
  if(n.type==='TEXT')continue;
  if('fills' in n&&Array.isArray(n.fills)&&n.fills.length&&n.fills.every(p=>p.type==='SOLID')){
   const isButton=n.type==='INSTANCE'&&Object.keys(n.componentProperties).some(k=>k.startsWith('Label#2:'));
   n.fills=[color(isButton?'forest':'sage')];
   if('strokes' in n){n.strokes=[color('forest')];n.strokeWeight=1;}
   mutated.push(n.id);
  }
 }
 for(const e of entries){
  const t=e.node;t.opacity=0;mutated.push(t.id);
  let parent=t.parent,isButton=false,isFooter=false;
  while(parent&&parent.id!==screen.id){
   if(parent.name==='Pie')isFooter=true;
   if(parent.type==='INSTANCE'&&Object.keys(parent.componentProperties).some(k=>k.startsWith('Label#2:')))isButton=true;
   parent=parent.parent;
  }
  if(isButton||isFooter||!t.visible)continue;
  const lines=e.height>38?2:1;
  for(let i=0;i<lines;i++){
   const bar=figma.createRectangle();screen.appendChild(bar);bar.name='Placeholder';bar.layoutPositioning='ABSOLUTE';
   const w=Math.min(e.width,Math.max(40,Math.min(220,e.width*.65)))*(i===1?.75:1);
   bar.resize(Math.max(1,w),e.fontSize>=22?12:6);bar.x=e.x;bar.y=e.y+Math.min(10,e.height/3)+i*16;bar.fills=[color('green')];bar.strokes=[];created.push(bar.id);
  }
 }
 screen.y-=200;mutated.push(screen.id);
}
root.resizeWithoutConstraints(2760,3840);mutated.push(root.id);
let visibleTextCount=0;
for(const t of root.findAllWithCriteria({types:['TEXT']})){
 let p=t,shown=true;while(p&&p.id!==root.id){if(!p.visible||p.opacity===0)shown=false;p=p.parent;}
 if(shown&&t.characters.trim())visibleTextCount++;
}
if(visibleTextCount)throw new Error('Visible text remains: '+visibleTextCount);
return {createdNodeIds:created,mutatedNodeIds:[...new Set(mutated)],sectionId:root.id,screens:screens.map(s=>({id:s.id,name:s.name,width:s.width,height:s.height})),visibleTextCount,prototypeLinkCount:root.findAll(n=>'reactions' in n&&n.reactions.length>0).length,placeholderCount:created.length};
