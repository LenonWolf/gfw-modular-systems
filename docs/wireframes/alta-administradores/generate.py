"""Generate editable SVG wireframes for Figma; no application code is changed."""
from pathlib import Path
from html import escape
import json
import zipfile

ROOT = Path(__file__).resolve().parent
MINT, SAGE, GREEN, FOREST, DEEP = '#A4F4CF', '#A9C2B6', '#688F7D', '#315C48', '#113323'

def text(x, y, value, size=16, weight='400', fill=DEEP):
    return f'<text x="{x}" y="{y}" font-family="Arial, sans-serif" font-size="{size}" font-weight="{weight}" fill="{fill}">{escape(value)}</text>'

def box(x, y, w, h, fill=SAGE, stroke=FOREST, dash=False):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{fill}" stroke="{stroke}" stroke-width="1.5"'+(' stroke-dasharray="6 5"' if dash else '')+'/>'

def button(x, y, w, label, primary=True):
    return box(x,y,w,44,DEEP if primary else SAGE)+text(x+16,y+28,label,15,'600',MINT if primary else DEEP)

def field(x,y,w,label,value='',error=None):
    return text(x,y,label,14,'600')+box(x,y+12,w,42,MINT)+text(x+12,y+39,value,15)+ (text(x,y+74,'! '+error,13,'600') if error else '')

def shell(active='Inicio',user='Ana / Encargada'):
    s=box(0,0,800,600)+box(0,0,800,64,MINT)+text(24,40,'SCRE / Empresa Ejemplo',20,'600')+text(590,38,user,14)
    s+=box(0,64,178,536,MINT)
    for i,label in enumerate(['Inicio','Administradores','Mi empresa']):
        yy=114+i*58
        if label==active:s+=box(12,yy-27,154,42,DEEP)+text(24,yy,label,14,'600',MINT)
        else:s+=text(24,yy,label,14)
    s+=text(24,572,'Cerrar sesión',14)+text(206,578,'EMPRESA EJEMPLO · Wireframe / datos ficticios',12)
    return s

def heading(title,subtitle):
    return text(206,108,title,25,'600')+text(206,138,subtitle,14)

def login(error=False):
    s=box(0,0,800,600)+box(0,0,270,600,DEEP)+text(28,54,'SCRE',26,'600',MINT)
    s+=text(28,260,'Tu empresa.',25,'400',MINT)+text(28,298,'Tu territorio.',25,'400',MINT)
    s+=text(28,552,'[Ilustración decorativa]',14,'400',MINT)
    s+=text(330,90,'Iniciar sesión',29,'600')+text(330,121,'Accede con tu cuenta de administrador.',15)
    if error:s+=box(330,145,400,58,MINT)+text(345,169,'! No pudimos iniciar sesión.',15,'600')+text(345,190,'Revisa tu correo y contraseña.',14)
    offset=62 if error else 0
    s+=field(330,175+offset,400,'Correo del administrador','ana@empresa.example')
    s+=field(330,259+offset,400,'Contraseña','••••••••••••')+text(654,298+offset,'Mostrar',13)
    s+=button(330,337+offset,400,'Iniciar sesión')+text(330,410+offset,'¿No tienes empresa? Registrar empresa',14)
    return s

def panel():
    s=shell()+heading('Bienvenida, Ana','Administra la información de tu empresa.')
    s+=box(206,175,558,115,MINT)+text(226,209,'Empresa Ejemplo',21,'600')+text(226,240,'Morelia, Michoacán',15)+text(226,270,'Tu sesión está activa.',14)
    s+=box(206,318,558,158,MINT)+text(226,352,'Administradores',21,'600')+text(226,383,'Gestiona quién administra esta empresa.',15)+button(226,408,260,'Ver administradores')
    return s

def listing(success=False):
    s=shell('Administradores')+heading('Administradores','Gestiona las cuentas de esta empresa.')
    s+=button(512,161,252,'Añadir administrador')
    if success:s+=box(206,220,558,54,MINT)+text(222,253,'✓ Administrador creado: Luis Pérez.',16,'600')
    top=306 if success else 250
    s+=box(206,top,558,40,DEEP)+text(220,top+26,'Nombre / correo',14,'600',MINT)+text(584,top+26,'Rol',14,'600',MINT)
    s+=box(206,top+40,558,67,MINT)+text(220,top+66,'Ana López · ana@empresa.example',14)+text(584,top+66,'Encargada',14)
    if success:s+=box(206,top+107,558,67,MINT)+text(220,top+133,'Luis Pérez · luis@empresa.example',14)+text(584,top+133,'Administrador',14)
    else:s+=text(206,top+140,'1 administrador · Puedes añadir otra cuenta.',14)
    return s

def form(errors=False):
    s=shell('Administradores')+heading('Añadir administrador','1. Datos de la cuenta → 2. Revisar y confirmar')
    s+=text(206,172,'Empresa: Empresa Ejemplo · Rol: Administrador',14,'600')
    if errors:s+=text(206,194,'! Revisa los campos señalados.',14,'600')
    s+=field(206,210,558,'Nombre completo *','' if errors else 'Luis Pérez','Escribe el nombre completo.' if errors else None)
    s+=field(206,300 if errors else 288,558,'Correo electrónico *','ana@empresa.example' if errors else 'luis@empresa.example','Este correo ya está registrado. Usa otro.' if errors else None)
    yy=390 if errors else 366
    s+=field(206,yy,266,'Contraseña *','••••••••••••')+field(498,yy,266,'Confirmar contraseña *','••••••••••••')
    s+=text(206,yy+76,'[Requisitos de contraseña por definir]',13)
    s+=button(206,493,128,'Cancelar',False)+button(516,493,248,'Revisar datos')
    return s

def review(error=False):
    s=shell('Administradores')+heading('Revisar administrador','2. Revisa los datos antes de crear la cuenta.')
    s+=box(206,172,558,236,MINT)
    for i,(label,value) in enumerate([('Nombre','Luis Pérez'),('Correo','luis@empresa.example'),('Empresa','Empresa Ejemplo'),('Rol','Administrador')]):
        s+=text(226,204+i*53,label,13,'600')+text(340,204+i*53,value,16)
    if error:s+=box(206,425,558,54,MINT)+text(220,447,'! No se pudo crear la cuenta.',15,'600')+text(220,467,'Inténtalo de nuevo; conserva los datos.',14)
    else:s+=text(206,443,'La cuenta quedará vinculada a esta empresa.',14)
    s+=button(206,499,148,'Volver a editar',False)+button(512,499,252,'Reintentar' if error else 'Crear administrador')
    return s

def forbidden():
    s=shell(user='Luis / Administrador')+heading('Acceso restringido','Tu cuenta no puede añadir administradores.')
    s+=box(206,190,558,205,MINT)+text(228,236,'Esta acción requiere permiso.',22,'600')
    s+=text(228,279,'Solicita ayuda al encargado de tu empresa.',16)+text(228,312,'No se muestran ni se modifican otras empresas.',14)
    s+=button(228,336,236,'Volver al inicio')
    return s

SCREENS = [
    ('01','Inicio de sesión',login(),'Iniciar sesión → 02. Credenciales incorrectas → A.'),
    ('02','Panel de la empresa',panel(),'Ver administradores → 03. Sin permiso → D.'),
    ('03','Lista de administradores',listing(),'Añadir administrador → 04.'),
    ('04','Datos de la nueva cuenta',form(),'Revisar datos → 05. Cancelar → 03. Datos inválidos → B.'),
    ('05','Revisión y confirmación',review(),'Crear administrador → 06. Editar → 04. Fallo → C.'),
    ('06','Cuenta creada y lista actualizada',listing(True),'Fin del recorrido. Añadir otro → 04.'),
    ('A','Error de inicio de sesión',login(True),'Corregir y reintentar → 02. Si falla, permanecer aquí.'),
    ('B','Campos inválidos / correo duplicado',form(True),'Corregir campos → 05. Mantener los demás datos.'),
    ('C','Error al guardar',review(True),'Reintentar → 06. Volver a editar → 04.'),
    ('D','Acceso sin permiso',forbidden(),'Volver al inicio → 02. No permitir el alta.'),
]

def svg(body,w=800,h=600):
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">{body}</svg>'

frames=ROOT/'pantallas'
frames.mkdir(exist_ok=True)
board=box(0,0,2672,3310,SAGE)+text(40,56,'SCRE · Alta de administradores',36,'600')
board+=text(40,93,'WIREFRAME DE BAJA FIDELIDAD · PROPUESTA ACADÉMICA · NO IMPLEMENTADO',17,'600')
board+=text(40,125,'Flujo confirmado: el encargado crea la cuenta con nombre, correo y contraseña. Alta directa.',16)
board+=text(40,156,'Ruta principal: 01 → 02 → 03 → 04 → 05 → 06. A–D muestran recuperación y permisos.',17,'600')

for index,(id,title,body,note) in enumerate(SCREENS):
    filename=f'{id}-'+{'01':'inicio-sesion','02':'panel','03':'administradores','04':'formulario','05':'confirmacion','06':'exito','A':'error-sesion','B':'error-campos','C':'error-guardar','D':'sin-permiso'}[id]+'.svg'
    (frames/filename).write_text(svg(body),encoding='utf-8')
    col=index%3; row=index//3; x=40+col*872; y=240+row*760
    board+=text(x,y-22,f'{id} / {title}',22,'600')
    board+=f'<g transform="translate({x} {y})" id="pantalla-{id}">{body}</g>'
    # Split annotations into short lines so they never overlap the next frame.
    words=note.split(); lines=['']
    for word in words:
        if len(lines[-1])+len(word)>78:lines.append('')
        lines[-1]+=(' ' if lines[-1] else '')+word
    for i,line in enumerate(lines):board+=text(x,y+630+i*22,line,15)
    if index in [0,1,3,4]:
        board+=f'<path d="M{x+810} {y+300} h44 l-9 -6 m9 6 -9 6" fill="none" stroke="{DEEP}" stroke-width="2"/>'

board+=f'<path d="M2594 540 H2632 V930 H20 V1300 H30 l-9 -6 m9 6 -9 6" fill="none" stroke="{DEEP}" stroke-width="2"/>'
board+=text(912,2610,'Decisiones y notas del flujo',24,'600')
for i,line in enumerate([
    '• Alta directa confirmada; este flujo no usa invitaciones por correo.',
    '• El encargado crea las nuevas cuentas de administradores.',
    '• Cada alta pertenece a la empresa de la sesión.',
    '• No se elige SUPERADMIN ni otra empresa en el formulario.',
    '• Contraseña oculta en revisión; nunca se muestra en el listado.',
    '• Al guardar: botón deshabilitado con texto «Creando…».',
    '• Al fallar: mensaje visible, foco en el resumen y datos conservados.',
    '• Cancelar no crea la cuenta; si hay cambios, confirmar descarte.',
    '• Tabulación: navegación → campos → acciones. Foco visible.',
    '• Presentación desktop; la adaptación móvil queda fuera del borrador.',
]):board+=text(912,2652+i*32,line,16)

(ROOT/'flujo-completo.svg').write_text(svg(board,2672,3310),encoding='utf-8')
(ROOT/'conexiones.json').write_text(json.dumps([
    {'origen':a,'accion':b,'destino':c} for a,b,c in [
        ('01','Credenciales válidas','02'),('01','Credenciales incorrectas','A'),
        ('02','Ver administradores','03'),('02','Acceso sin permiso','D'),
        ('03','Añadir administrador','04'),('04','Cancelar','03'),
        ('04','Revisar datos válidos','05'),('04','Campos inválidos o correo duplicado','B'),
        ('05','Volver a editar','04'),('05','Crear administrador','06'),
        ('05','Fallo al guardar','C'),('06','Añadir otro','04'),
        ('A','Corregir y reintentar','02'),('B','Corregir y revisar','05'),
        ('C','Reintentar con éxito','06'),('C','Volver a editar','04'),('D','Volver al inicio','02')
    ]],ensure_ascii=False,indent=2),encoding='utf-8')
with zipfile.ZipFile(ROOT/'wireframes-figma.zip','w',zipfile.ZIP_DEFLATED) as archive:
    for path in [ROOT/'flujo-completo.svg',ROOT/'conexiones.json',*frames.glob('*.svg')]:
        archive.write(path,path.relative_to(ROOT))
print(f'Generated {len(SCREENS)} screens, board and Figma import ZIP in {ROOT}')
