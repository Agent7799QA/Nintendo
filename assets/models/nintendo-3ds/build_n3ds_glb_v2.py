from __future__ import annotations
import math, json, hashlib, os
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont
import trimesh
from trimesh.visual import TextureVisuals
from trimesh.visual.material import PBRMaterial

OUT = Path(__file__).resolve().parent
OUT.mkdir(exist_ok=True)

# ---------- helpers ----------
def rgba(hexstr):
    s=hexstr.lstrip('#')
    return [int(s[i:i+2],16) for i in (0,2,4)] + [255]

MATS = {}
def material(name, color, metallic=0.15, roughness=0.45):
    if name not in MATS:
        MATS[name] = PBRMaterial(
            name=name,
            baseColorFactor=rgba(color),
            metallicFactor=float(metallic),
            roughnessFactor=float(roughness),
            doubleSided=False,
        )
    return MATS[name]

COL = {
    'aqua': '#0a9cbc',
    'aqua_dark': '#077b96',
    'aqua_light': '#33b9d2',
    'aqua_shadow': '#066377',
    'black': '#101820',
    'black2': '#202a33',
    'gray': '#cbd2d9',
    'gray_dark': '#6d7985',
    'glass': '#edf2f7',
    'white': '#f7fbff',
    'led_blue': '#4cc9ff',
    'led_green': '#43f0a6',
    'orange': '#ee7d2d',
}
for n,c,m,r in [
    ('aqua', COL['aqua'], 0.24, 0.25),
    ('aqua_dark', COL['aqua_dark'], 0.22, 0.36),
    ('aqua_light', COL['aqua_light'], 0.22, 0.22),
    ('aqua_shadow', COL['aqua_shadow'], 0.18, 0.44),
    ('black', COL['black'], 0.05, 0.25),
    ('black2', COL['black2'], 0.06, 0.34),
    ('gray', COL['gray'], 0.75, 0.22),
    ('gray_dark', COL['gray_dark'], 0.65, 0.35),
    ('glass', COL['glass'], 0.02, 0.12),
    ('white', COL['white'], 0.0, 0.65),
    ('led_blue', COL['led_blue'], 0.02, 0.18),
    ('led_green', COL['led_green'], 0.02, 0.18),
    ('orange', COL['orange'], 0.12, 0.3),
]:
    material(n,c,m,r)


def rounded_rect_points(w, h, r, steps=10, inset=0.0):
    w2, h2 = w - 2*inset, h - 2*inset
    rr = max(0.01, r - inset)
    hw, hh = w2/2, h2/2
    centers = [(hw-rr, hh-rr, 0), (-hw+rr, hh-rr, 90), (-hw+rr, -hh+rr, 180), (hw-rr, -hh+rr, 270)]
    pts = []
    for cx, cy, start in centers:
        for deg in np.linspace(start, start+90, steps, endpoint=False):
            a = math.radians(deg)
            pts.append((cx + rr*math.cos(a), cy + rr*math.sin(a)))
    return np.array(pts, dtype=float)


def rounded_box(w, h, t, r, bevel=0.7, steps=10):
    # Convex solid from 4 rings + 2 center caps.
    b = min(bevel, max(0.0, t*0.4), r*0.7)
    z0, z1 = -t/2, t/2
    profiles = [(z0, b), (z0+b, 0.0), (z1-b, 0.0), (z1, b)] if b > 0 else [(z0, 0.0), (z1, 0.0)]
    n = steps * 4
    verts = []
    faces = []
    for z, off in profiles:
        ring = rounded_rect_points(w, h, r, steps=steps, inset=off)
        verts.extend([(x, y, z) for x, y in ring])
    for ring_idx in range(len(profiles)-1):
        a = ring_idx*n
        bidx = (ring_idx+1)*n
        for i in range(n):
            j = (i+1) % n
            faces.append((a+i, a+j, bidx+j))
            faces.append((a+i, bidx+j, bidx+i))
    # cap centers
    verts.extend([(0, 0, z0), (0, 0, z1)])
    cbot, ctop = len(verts)-2, len(verts)-1
    for i in range(n):
        j = (i+1) % n
        faces.append((cbot, j, i))
    top_offset = (len(profiles)-1)*n
    for i in range(n):
        j = (i+1) % n
        faces.append((ctop, top_offset+i, top_offset+j))
    mesh = trimesh.Trimesh(vertices=np.array(verts), faces=np.array(faces), process=True)
    if mesh.volume < 0:
        mesh.invert()
    return mesh


def transform(mesh, T):
    m = mesh.copy()
    m.apply_transform(T)
    return m


def T(x=0,y=0,z=0):
    M = np.eye(4)
    M[:3,3] = [x,y,z]
    return M

def Rx(a):
    c,s=math.cos(a), math.sin(a)
    return np.array([[1,0,0,0],[0,c,-s,0],[0,s,c,0],[0,0,0,1]], dtype=float)

def Ry(a):
    c,s=math.cos(a), math.sin(a)
    return np.array([[c,0,s,0],[0,1,0,0],[-s,0,c,0],[0,0,0,1]], dtype=float)

def Rz(a):
    c,s=math.cos(a), math.sin(a)
    return np.array([[c,-s,0,0],[s,c,0,0],[0,0,1,0],[0,0,0,1]], dtype=float)


def cylinder_x(radius, length, sections=40):
    c = trimesh.creation.cylinder(radius=radius, height=length, sections=sections)
    c.apply_transform(Ry(math.pi/2))
    return c


def cylinder_z(radius, length, sections=40):
    return trimesh.creation.cylinder(radius=radius, height=length, sections=sections)

def cylinder_y(radius, length, sections=40):
    c=trimesh.creation.cylinder(radius=radius,height=length,sections=sections)
    c.apply_transform(Rx(math.pi/2))
    return c


def box_xyz(size):
    return trimesh.creation.box(extents=size)


def set_material(mesh, matname):
    mesh.visual = TextureVisuals(material=MATS[matname])
    return mesh


def textured_plane_xy(w, h, image, normal='+z'):
    # plane centered, in XY plane at z=0
    verts = np.array([[-w/2,-h/2,0],[w/2,-h/2,0],[w/2,h/2,0],[-w/2,h/2,0]], dtype=float)
    if normal == '+z':
        faces = np.array([[0,1,2],[0,2,3]])
    else:
        faces = np.array([[0,2,1],[0,3,2]])
    uv = np.array([[0,1],[1,1],[1,0],[0,0]], dtype=float)
    m = trimesh.Trimesh(vertices=verts, faces=faces, process=False)
    m.visual = TextureVisuals(
        uv=uv,
        material=PBRMaterial(name='screen_tex', baseColorTexture=image, metallicFactor=0.0, roughnessFactor=0.18, doubleSided=False)
    )
    return m


def label_img(text, size=(800,600), fg=(255,255,255), bg=(242,247,251)):
    img = Image.new('RGB', size, bg)
    d = ImageDraw.Draw(img)
    # avoid external fonts; simple geometric UI strips
    if text:
        # crude box and text represented by bars to avoid font deps and mirrored weirdness
        w,h = size
        d.rounded_rectangle((int(w*0.18), int(h*0.46), int(w*0.82), int(h*0.53)), radius=6, fill=(210,220,230))
    return img

def text_decal(text, width=260, height=150, size=93, color=(247,253,255,255)):
    """Original clean vector-like labels rasterized to tiny RGBA decals, no scan textures."""
    im=Image.new('RGBA',(width,height),(0,0,0,0))
    d=ImageDraw.Draw(im)
    font_path='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
    try: f=ImageFont.truetype(font_path,size)
    except OSError: f=ImageFont.load_default()
    box=d.textbbox((0,0),text,font=f)
    d.text(((width-(box[2]-box[0]))/2-box[0],(height-(box[3]-box[1]))/2-box[1]),text,font=f,fill=color)
    return im

def label_plane(text,w,h,x,y,z,fontsize=93,where='base',rot=None):
    im=text_decal(text,260,150,fontsize)
    mesh=textured_plane_xy(w,h,im)
    mesh.visual.material.alphaMode='BLEND'
    mesh.visual.material.doubleSided=True
    mesh.apply_transform(T(x,y,z))
    return mesh

scene = trimesh.Scene()

# ---------- dimensions (mm) ----------
W = 134.0
D = 74.0
# Original Nintendo 3DS (CTR-001): 134 x 74 x 21 mm when closed;
# base and lid wall thicknesses are an approximation, together ~21 mm.
# Model orientation is Y-up (glTF convention) after final conversion.
MODEL_VERSION = '2.0'

base_t = 11.6
lid_t = 9.4
base_r = 8.0
lid_r = 7.5
open_deg = 109.0
hinge_y = -D/2 + 5.2  # rear side in local top view coordinate
hinge_z = base_t/2 - 1.2

# Coordinate system before export: X right, Y forward, Z up. Closed unit scale: mm.
# Build base.
base_shell = rounded_box(W, D, base_t, base_r, bevel=1.2, steps=12)
set_material(base_shell, 'aqua')
scene.add_geometry(base_shell, geom_name='base_shell')
# subtle top outer trim
base_trim = transform(rounded_box(W-2.6, D-2.6, 0.9, base_r-0.7, bevel=0.2, steps=12), T(0,0, base_t/2-0.2))
set_material(base_trim, 'aqua_light')
scene.add_geometry(base_trim, geom_name='base_trim')
# front lip dark seam
front_seam = transform(box_xyz([W-10, 0.8, 0.45]), T(0, D/2-1.5, -base_t/2+1.8))
set_material(front_seam, 'aqua_shadow')
scene.add_geometry(front_seam, geom_name='front_seam')

# base bezel and lower screen
lower_bezel = transform(rounded_box(72, 52, 1.4, 3.2, bevel=0.2, steps=10), T(0, -3.5, base_t/2+0.2))
set_material(lower_bezel, 'aqua_dark')
scene.add_geometry(lower_bezel, geom_name='lower_bezel_outer')
lower_inner = transform(rounded_box(64.8, 45.2, 0.9, 1.5, bevel=0.1, steps=8), T(0, -3.5, base_t/2+0.85))
set_material(lower_inner, 'black2')
scene.add_geometry(lower_inner, geom_name='lower_bezel_inner')
lower_glass = transform(rounded_box(60.8, 41.2, 0.3, 1.0, bevel=0.05, steps=8), T(0, -3.5, base_t/2+1.22))
set_material(lower_glass, 'glass')
scene.add_geometry(lower_glass, geom_name='lower_screen_glass')
lower_tex = textured_plane_xy(59.6, 40.0, label_img('', (768,576)), normal='+z')
lower_tex.apply_transform(T(0,-3.5, base_t/2+1.42))
scene.add_geometry(lower_tex, geom_name='lower_screen_tex')

# circle pad
ring = transform(cylinder_z(8.8, 0.8, sections=64), T(-47.5, -18.0, base_t/2+0.45))
set_material(ring, 'aqua_shadow'); scene.add_geometry(ring, geom_name='circlepad_ring')
well = transform(cylinder_z(7.4, 0.5, sections=64), T(-47.5, -18.0, base_t/2+0.8))
set_material(well, 'black2'); scene.add_geometry(well, geom_name='circlepad_well')
pad = transform(cylinder_z(6.5, 1.7, sections=64), T(-47.5, -18.0, base_t/2+1.75))
set_material(pad, 'gray'); scene.add_geometry(pad, geom_name='circlepad')
pad_top = transform(cylinder_z(5.8, 0.24, sections=64), T(-47.5, -18.0, base_t/2+2.5))
set_material(pad_top, 'white'); scene.add_geometry(pad_top, geom_name='circlepad_top')

# D-pad as 5 small boxes merged visually
arm=10.5; thick=1.7; half=3.2
for i,(sx,sy) in enumerate([(arm,half),(half,arm)]):
    dp = transform(box_xyz([sx*2, sy*2, thick]), T(-48.0, 14.0, base_t/2+1.7))
    set_material(dp, 'aqua_dark'); scene.add_geometry(dp, geom_name=f'dpad_arm_{i}')
# top highlight
for i,(sx,sy) in enumerate([(arm-0.8,half-0.4),(half-0.4,arm-0.8)]):
    dp = transform(box_xyz([sx*2, sy*2, 0.28]), T(-48.0, 14.0, base_t/2+2.56))
    set_material(dp, 'aqua_light'); scene.add_geometry(dp, geom_name=f'dpad_hi_{i}')

# ABXY
abxy = [('X', 49.4, -15.2), ('Y', 40.2, -6.4), ('A', 58.6, -6.4), ('B', 49.4, 2.6)]
for label,x,y in abxy:
    b0 = transform(cylinder_z(4.9, 0.45, sections=48), T(x,y,base_t/2+0.48)); set_material(b0,'aqua_shadow'); scene.add_geometry(b0, geom_name=f'btn_ring_{label}')
    b1 = transform(cylinder_z(4.0, 1.2, sections=48), T(x,y,base_t/2+1.25)); set_material(b1,'aqua_dark'); scene.add_geometry(b1, geom_name=f'btn_{label}')
    b2 = transform(cylinder_z(3.7, 0.23, sections=48), T(x,y,base_t/2+1.95)); set_material(b2,'aqua_light'); scene.add_geometry(b2, geom_name=f'btn_{label}_top')

# Recessed button glyphs — original crisp decals over the 3D button caps.
for lab,x,y in abxy:
    label=label_plane(lab,5.6,4.0,x,y,base_t/2+2.13,fontsize=113)
    scene.add_geometry(label,geom_name=f'button_label_{lab}')
# D-pad directional micro-engraving; improves identification from above.
for lab,x,y in [('U',-48,-0.2),('D',-48,28.2),('L',-61,14),('R',-35,14)]:
    # these are slim surface marks, not a full additional physical button.
    mark=transform(box_xyz([1.7, .37, .09]),T(x,y,base_t/2+2.76))
    set_material(mark,'aqua_light');scene.add_geometry(mark,geom_name=f'dpad_mark_{lab}')

# start/select/home strips
for n,x,w in [('SELECT', -20.0, 16.0), ('HOME', 0.0, 18.0), ('START', 20.0, 16.0)]:
    btn = transform(rounded_box(w, 6.0, 0.55, 1.3, bevel=0.08, steps=8), T(x, 27.7, base_t/2+0.45))
    set_material(btn,'aqua_shadow'); scene.add_geometry(btn, geom_name=f'{n.lower()}_strip')
# Original 3DS has three discrete SELECT/HOME/START keys, stamped in the shell.
for text,x in [('SELECT',-20),('HOME',0),('START',20)]:
    decal=label_plane(text,13.0,3.05,x,27.7,base_t/2+.79,fontsize=39)
    scene.add_geometry(decal,geom_name=f'control_key_label_{text}')

# power button and LEDs
power = transform(rounded_box(8.4, 8.2, 0.65, 1.3, bevel=0.1, steps=8), T(56.0, 29.0, base_t/2+0.45)); set_material(power, 'aqua_shadow'); scene.add_geometry(power, geom_name='power_surround')
pwr2 = transform(cylinder_z(2.8, 0.9, sections=32), T(56.0, 29.0, base_t/2+1.2)); set_material(pwr2, 'aqua_light'); scene.add_geometry(pwr2, geom_name='power_button')
for i,(x,col) in enumerate([(26.0,'led_blue'), (33.0,'gray')]):
    led = transform(rounded_box(4.5, 1.7, 0.45, 0.5, bevel=0.05, steps=6), T(x, 35.4, -base_t/2+2.0))
    set_material(led,col); scene.add_geometry(led, geom_name=f'front_led_{i}')
# Laser-etched power mark (stylized circular power glyph) over the lower right key.
ring=transform(cylinder_z(1.62,.07,sections=38),T(56.0,29.0,base_t/2+1.70))
set_material(ring,'white');scene.add_geometry(ring,geom_name='power_symbol_disk')
line=transform(box_xyz([.40,2.2,.11]),T(56,29.7,base_t/2+1.78))
set_material(line,'aqua_dark');scene.add_geometry(line,geom_name='power_symbol_stroke')

# front camera hole
frontcam = transform(cylinder_y(2.1, 0.9, sections=36), T(0, D/2-0.6, -1.5))
set_material(frontcam,'black'); scene.add_geometry(frontcam, geom_name='headphone_front_jack')
front_jack_bevel = transform(cylinder_y(2.7, 0.25, sections=36), T(0,D/2-0.3,-1.5))
set_material(front_jack_bevel,'gray_dark');scene.add_geometry(front_jack_bevel,geom_name='headphone_front_trim')

# slots / ports on base edges
# SD slot left edge
sd_slot = transform(box_xyz([1.2, 17.0, 5.0]), T(-W/2+0.7, 16.0, 0.0)); set_material(sd_slot,'black2'); scene.add_geometry(sd_slot, geom_name='sd_slot')
# stylus slot right edge
stylus = transform(rounded_box(5.6, 1.5, 4.2, .5, bevel=.15,steps=6), T(24.0,-D/2+0.65,-1.0)); set_material(stylus,'black2'); scene.add_geometry(stylus, geom_name='rear_stylus_slot')
# game cart slot rear center
cart_slot = transform(box_xyz([34.0, 2.0, 5.0]), T(0, -D/2+0.9, -0.5)); set_material(cart_slot,'black2'); scene.add_geometry(cart_slot, geom_name='gamecard_slot')
# charge port rear left
charge_port = transform(rounded_box(9.5, 2.0, 3.9, .75,bevel=.15,steps=6), T(43.0, -D/2+0.85, -0.5)); set_material(charge_port,'gray_dark'); scene.add_geometry(charge_port, geom_name='rear_charge_port')
# headphone jack right front
# The 3.5mm headphone jack is on the middle front edge (see headphone_front_jack).
# volume rocker left edge
vol_box = transform(rounded_box(1.4, 10.0, 3.1, 0.4, bevel=0.05, steps=6), T(-W/2+0.7, 3.0, 1.2)); set_material(vol_box,'gray'); scene.add_geometry(vol_box, geom_name='volume_rocker')
# wifi slider right edge small
wifi = transform(rounded_box(1.3, 6.0, 2.6, 0.3, bevel=0.05, steps=6), T(W/2-0.65, -1.0, 0.8)); set_material(wifi,'gray'); scene.add_geometry(wifi, geom_name='wifi_switch')

# underside feet and screws
for i,(x,y) in enumerate([(-58, 30.5), (58,30.5), (-58,-30.5), (58,-30.5)]):
    ft = transform(rounded_box(4.0,4.0,0.4,0.7,bevel=0.02,steps=6), T(x,y,-base_t/2-0.1))
    set_material(ft,'gray_dark'); scene.add_geometry(ft, geom_name=f'foot_{i}')
for i,(x,y) in enumerate([(-56,-26),(56,-26),(-56,24),(56,24)]):
    sc = transform(cylinder_z(1.0,0.4,sections=20), T(x,y,-base_t/2-0.08)); set_material(sc,'gray'); scene.add_geometry(sc, geom_name=f'screw_{i}')

# Fine exterior details: rear IR window, docking contacts, seam and backplate.
for x in (-35.8,35.8):
    c=transform(rounded_box(3.0,1.5,2.0,.35,bevel=.04,steps=6),T(x,-D/2+.35,1.1))
    set_material(c,'gray');scene.add_geometry(c,geom_name=f'rear_dock_contact_{int(x)}')
ir=transform(rounded_box(6.3,1.4,3.5,.6,bevel=.08,steps=6),T(-21,-D/2+.75,0.1))
set_material(ir,'black2');scene.add_geometry(ir,geom_name='rear_IR_window')
# Back cover perimeter as a subtle inset aqua panel, never a gap in the solid shell.
battery=transform(rounded_box(106,59,.28,4,bevel=.05,steps=12),T(0,0,-base_t/2-.11))
set_material(battery,'aqua_dark');scene.add_geometry(battery,geom_name='underside_battery_cover_outline')
backplate=transform(rounded_box(102,55,.22,3.2,bevel=.05,steps=12),T(0,0,-base_t/2-.29))
set_material(backplate,'aqua');scene.add_geometry(backplate,geom_name='underside_battery_cover')
for x in (-50,50):
    screw=transform(cylinder_z(.84,.22,sections=24),T(x,-26,-base_t/2-.5))
    set_material(screw,'gray_dark');scene.add_geometry(screw,geom_name=f'underside_battery_screw_{x}')
# Tiny front status lenses and clean housing seams.
for x in (36.5,42.0):
    indicator=transform(rounded_box(2.0,1.4,.28,.45,bevel=.03,steps=6),T(x,D/2-.1,-base_t/2+2.1))
    set_material(indicator,'led_green' if x>40 else 'led_blue')
    scene.add_geometry(indicator,geom_name=f'front_status_lens_{int(x)}')

# Hinges and lid assembly (connected to base)
# Hinge barrels across rear edge, with caps and a continuous pin. They visibly connect lid and base.
pin = transform(cylinder_x(2.2, W-14.0, sections=48), T(0, hinge_y, hinge_z))
set_material(pin,'gray_dark'); scene.add_geometry(pin, geom_name='hinge_pin')
for side, x in [('L', -54.5), ('R', 54.5)]:
    outer = transform(cylinder_x(5.2, 14.0, sections=52), T(x, hinge_y, hinge_z))
    set_material(outer,'aqua'); scene.add_geometry(outer, geom_name=f'hinge_outer_{side}')
for side, x in [('C', 0.0)]:
    center = transform(cylinder_x(3.4, 82.0, sections=52), T(x, hinge_y, hinge_z))
    set_material(center,'aqua_shadow'); scene.add_geometry(center, geom_name='hinge_center')
# Chassis-to-hinge couplers overlap both the hinge sleeves and the continuous base.
for side,x in [('L',-54.5),('R',54.5)]:
    mount=transform(rounded_box(17,10,5.6,2.7,bevel=.45,steps=10),T(x,hinge_y+2.9,base_t/2-1.1))
    set_material(mount,'aqua');scene.add_geometry(mount,geom_name=f'hinge_chassis_mount_{side}')
# Shoulder buttons attached near hinge on top of base
for side, x in [('L', -56.0), ('R', 56.0)]:
    sh = transform(rounded_box(12.5, 5.2, 2.4, 1.0, bevel=0.15, steps=8), T(x, hinge_y+2.0, base_t/2+1.0))
    set_material(sh,'gray_dark'); scene.add_geometry(sh, geom_name=f'shoulder_{side}')

# Lid local geometry assembled around same hinge axis.
lid_local = []
# Main lid shell centered slightly behind screen panel so bottom edge meets hinge barrels
main_lid = rounded_box(W, D-1.0, lid_t, lid_r, bevel=0.9, steps=12)
main_lid.apply_transform(T(0, -1.0, 0))
set_material(main_lid,'aqua'); lid_local.append(('lid_shell', main_lid))
out_trim = transform(rounded_box(W-3.0, D-4.0, 0.8, lid_r-0.9, bevel=0.1, steps=12), T(0, -1.0, lid_t/2-0.1))
set_material(out_trim,'aqua_light'); lid_local.append(('lid_trim', out_trim))
# inner bezel near inner face (negative z local)
inner_panel = transform(rounded_box(W-6.0, D-5.2, 0.6, lid_r-1.2, bevel=0.08, steps=10), T(0, -1.2, -lid_t/2+0.18))
set_material(inner_panel,'black'); lid_local.append(('lid_inner_panel', inner_panel))
upper_bezel = transform(rounded_box(85.0, 51.5, 1.05, 3.0, bevel=0.1, steps=10), T(0, -2.0, -lid_t/2-0.18))
set_material(upper_bezel,'black2'); lid_local.append(('upper_bezel', upper_bezel))
upper_glass = transform(rounded_box(78.6, 44.2, 0.28, 1.2, bevel=0.04, steps=8), T(0,-2.0,-lid_t/2-0.70))
set_material(upper_glass,'glass'); lid_local.append(('upper_glass', upper_glass))
# screen plane inward-facing (toward negative local z)
up_tex = textured_plane_xy(76.8, 42.6, label_img('', (1024,640)), normal='-z')
up_tex.apply_transform(T(0,-2.0,-lid_t/2-0.88)); lid_local.append(('upper_screen_tex', up_tex))
# Engraved 3D status guide beside the slider, lens flash and edge brackets.
slider_ticks=[]
for yy in (-11.1,-8.5,-5.9,1.3,4.0):
    tick=transform(rounded_box(2.3,.35,.10,.1,bevel=.0,steps=5),T(58.7,yy,-lid_t/2-.57))
    set_material(tick,'gray_dark');lid_local.append((f'slider_tick_{int(yy*10)}',tick))
# inner speaker perforation blocks
for side, sx in [('L', -54.0), ('R', 54.0)]:
    for j,(dx,dy) in enumerate([(0,0),(-2.5,0),(2.5,0),(0,2.5),(0,-2.5)]):
        sp = transform(cylinder_z(0.9, 0.60, sections=20), T(sx+dx, -3.0+dy, -lid_t/2-0.52))
        set_material(sp,'gray_dark'); lid_local.append((f'speaker_{side}_{j}', sp))
        inner=transform(cylinder_z(.53,.63,sections=20),T(sx+dx,-3.0+dy,-lid_t/2-.75))
        set_material(inner,'black');lid_local.append((f'speaker_inner_{side}_{j}',inner))
# inner camera and slider
camring = transform(cylinder_z(2.2,0.35,sections=32), T(0, 26.8, -lid_t/2-0.20)); set_material(camring,'gray_dark'); lid_local.append(('inner_camring', camring))
camlens = transform(cylinder_z(1.4,0.42,sections=32), T(0,26.8,-lid_t/2-0.45)); set_material(camlens,'black'); lid_local.append(('inner_camera', camlens))
slider_track = transform(rounded_box(2.4, 13.5, 0.5, 0.6, bevel=0.05, steps=6), T(61.0, -1.8, -lid_t/2-0.15)); set_material(slider_track,'gray_dark'); lid_local.append(('slider_track', slider_track))
slider_knob = transform(rounded_box(4.2, 2.8, 0.8, 0.5, bevel=0.08, steps=6), T(61.0, -6.0, -lid_t/2-0.55)); set_material(slider_knob,'gray'); lid_local.append(('slider_knob', slider_knob))
# Fine top-surface microphone aperture just above lower LCD.
microphone=transform(cylinder_z(.52,.18,sections=22),T(29.7,-29.5,base_t/2+.53))
set_material(microphone,'black');scene.add_geometry(microphone,geom_name='inner_microphone')
# outer rear cameras on outside face
for idx, sx in enumerate([-23.0, 23.0]):
    cr = transform(cylinder_z(2.4,0.35,sections=32), T(sx, 27.0, lid_t/2+0.16)); set_material(cr,'gray_dark'); lid_local.append((f'outer_cam_ring_{idx}', cr))
    cl = transform(cylinder_z(1.45,0.44,sections=32), T(sx,27.0,lid_t/2+0.42)); set_material(cl,'black'); lid_local.append((f'outer_cam_{idx}', cl))
outer_led = transform(cylinder_z(0.8,0.3,sections=20), T(32.5, 27.0, lid_t/2+0.18)); set_material(outer_led,'orange'); lid_local.append(('outer_led', outer_led))
# subtle side recesses on lid sides
for side, sx in [('L', -W/2+0.8), ('R', W/2-0.8)]:
    recess = transform(rounded_box(1.4, 9.0, 3.8, 0.3, bevel=0.03, steps=6), T(sx, 10.0, 0.0))
    set_material(recess,'black2'); lid_local.append((f'lid_side_recess_{side}', recess))

# Inner hinge collar tabs bridge the lower lid edge to the rear pivot.
# They are distinct from the screw heads / surface decorations.
for side,sx in [('L',-54.5),('R',54.5)]:
    collar=transform(rounded_box(14.0,8.5,6.0,1.9,bevel=.4,steps=9),T(sx,-(D-1.0)/2+2.6,0))
    set_material(collar,'aqua');lid_local.append((f'lid_hinge_tab_{side}',collar))
    lip=transform(rounded_box(12.7,7.8,.65,1.45,bevel=.12,steps=8),T(sx,-(D-1.0)/2+2.6,-3.12))
    set_material(lip,'aqua_dark');lid_local.append((f'lid_hinge_tab_seam_{side}',lip))

# Hinge joint — the lower edge of the lid physically sits inside the rear barrel.
# The old reconstruction pivoted around y=-28.8, causing the bottom edge to float.
# Lid local bottom is near -D/2; use that as its mechanical hinge axis.
lid_pivot_local_y = -(D-1.0)/2 + 1.35
lid_pivot_local_z = 0.0
lid_world = T(0, hinge_y, hinge_z) @ Rx(math.radians(open_deg)) @ T(0,-lid_pivot_local_y,-lid_pivot_local_z)
for name, mesh in lid_local:
    mesh = transform(mesh, lid_world)
    scene.add_geometry(mesh, geom_name=name)

# Export as Y-up glTF: [x, y_forward, z_up] -> [x, z_up, y_forward].
# The transformation has negative determinant, so Trimesh adjusts face winding to
# keep outward normals. Screens/controls face the viewer from +Z in Three.js.
from_to_gltf = np.array([[1,0,0,0],[0,0,1,0],[0,1,0,0],[0,0,0,1]],dtype=float)
for geom in scene.geometry.values():
    geom.apply_transform(from_to_gltf)
    geom.apply_scale(.001)


# Export
out_glb = OUT / 'Nintendo3DS_CleanInteractive_v2.glb'
out_glb.write_bytes(scene.export(file_type='glb'))

# report
check = trimesh.load(out_glb, force='scene')
report = {
    'file': out_glb.name,
    'sha256': hashlib.sha256(out_glb.read_bytes()).hexdigest(),
    'geometry_count': len(check.geometry),
    'triangle_count': int(sum(len(g.faces) for g in check.geometry.values())),
    'bounds_m': check.bounds.tolist(),
    'extents_m': check.extents.tolist(),
    'glb_bytes': out_glb.stat().st_size,
    'note': 'Pristine CTR-001 stylized v2. Lid hinge joint repositioned, true Y-up, precise front/back component mapping. No damaged texture atlas used.'
}
(OUT/'report_v2.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
print(json.dumps(report, ensure_ascii=False, indent=2))
