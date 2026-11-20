from __future__ import annotations
import math, json, hashlib, os
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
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
    'black': '#11161c',
    'black2': '#1e252d',
    'gray': '#cfd5dc',
    'gray_dark': '#6d7985',
    'glass': '#edf2f7',
    'white': '#f7fbff',
    'led_blue': '#4cc9ff',
    'led_green': '#43f0a6',
    'orange': '#ee7d2d',
}
for n,c,m,r in [
    ('aqua', COL['aqua'], 0.24, 0.28),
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

scene = trimesh.Scene()

# ---------- dimensions (mm) ----------
W = 134.0
D = 74.0
base_t = 17.0
lid_t = 12.0
base_r = 8.0
lid_r = 7.5
open_deg = 108.0
hinge_y = -D/2 + 7.0  # rear side in local top view coordinate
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

# start/select/home strips
for n,x,w in [('SELECT', -20.0, 16.0), ('HOME', 0.0, 18.0), ('START', 20.0, 16.0)]:
    btn = transform(rounded_box(w, 6.0, 0.55, 1.3, bevel=0.08, steps=8), T(x, 27.7, base_t/2+0.45))
    set_material(btn,'aqua_shadow'); scene.add_geometry(btn, geom_name=f'{n.lower()}_strip')
# power button and LEDs
power = transform(rounded_box(8.4, 8.2, 0.65, 1.3, bevel=0.1, steps=8), T(56.0, 29.0, base_t/2+0.45)); set_material(power, 'aqua_shadow'); scene.add_geometry(power, geom_name='power_surround')
pwr2 = transform(cylinder_z(2.8, 0.9, sections=32), T(56.0, 29.0, base_t/2+1.2)); set_material(pwr2, 'aqua_light'); scene.add_geometry(pwr2, geom_name='power_button')
for i,(x,col) in enumerate([(26.0,'led_blue'), (33.0,'gray')]):
    led = transform(rounded_box(4.5, 1.7, 0.45, 0.5, bevel=0.05, steps=6), T(x, 35.4, -base_t/2+2.0))
    set_material(led,col); scene.add_geometry(led, geom_name=f'front_led_{i}')
# front camera hole
frontcam = transform(cylinder_y := cylinder_x(2.2, 2.6, sections=32), T(0, D/2-0.9, -1.5))
set_material(frontcam,'black'); scene.add_geometry(frontcam, geom_name='front_camera')

# slots / ports on base edges
# SD slot left edge
sd_slot = transform(box_xyz([1.2, 17.0, 5.0]), T(-W/2+0.7, 16.0, 0.0)); set_material(sd_slot,'black2'); scene.add_geometry(sd_slot, geom_name='sd_slot')
# stylus slot right edge
stylus = transform(box_xyz([1.2, 20.0, 3.2]), T(W/2-0.7, 18.5, -2.5)); set_material(stylus,'black2'); scene.add_geometry(stylus, geom_name='stylus_slot')
# game cart slot rear center
cart_slot = transform(box_xyz([34.0, 2.0, 5.0]), T(0, -D/2+0.9, -0.5)); set_material(cart_slot,'black2'); scene.add_geometry(cart_slot, geom_name='gamecard_slot')
# charge port rear left
charge_port = transform(box_xyz([9.5, 2.0, 4.2]), T(-41.0, -D/2+0.95, -0.5)); set_material(charge_port,'gray_dark'); scene.add_geometry(charge_port, geom_name='charge_port')
# headphone jack right front
jack = transform(cylinder_x(2.2, 1.5, sections=28), T(W/2-1.2, 30.0, -1.0)); set_material(jack,'black'); scene.add_geometry(jack, geom_name='headphone_jack')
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
# inner speaker perforation blocks
for side, sx in [('L', -54.0), ('R', 54.0)]:
    for j,(dx,dy) in enumerate([(0,0),(-2.5,0),(2.5,0),(0,2.5),(0,-2.5)]):
        sp = transform(cylinder_z(0.8, 0.5, sections=16), T(sx+dx, -3.0+dy, -lid_t/2-0.12))
        set_material(sp,'black'); lid_local.append((f'speaker_{side}_{j}', sp))
# inner camera and slider
camring = transform(cylinder_z(2.2,0.35,sections=32), T(0, 26.8, -lid_t/2-0.20)); set_material(camring,'gray_dark'); lid_local.append(('inner_camring', camring))
camlens = transform(cylinder_z(1.4,0.42,sections=32), T(0,26.8,-lid_t/2-0.45)); set_material(camlens,'black'); lid_local.append(('inner_camera', camlens))
slider_track = transform(rounded_box(2.4, 13.5, 0.5, 0.6, bevel=0.05, steps=6), T(61.0, -1.8, -lid_t/2-0.15)); set_material(slider_track,'gray_dark'); lid_local.append(('slider_track', slider_track))
slider_knob = transform(rounded_box(4.2, 2.8, 0.8, 0.5, bevel=0.08, steps=6), T(61.0, -6.0, -lid_t/2-0.55)); set_material(slider_knob,'gray'); lid_local.append(('slider_knob', slider_knob))
# outer rear cameras on outside face
for idx, sx in enumerate([-23.0, 23.0]):
    cr = transform(cylinder_z(2.4,0.35,sections=32), T(sx, 27.0, lid_t/2+0.16)); set_material(cr,'gray_dark'); lid_local.append((f'outer_cam_ring_{idx}', cr))
    cl = transform(cylinder_z(1.45,0.44,sections=32), T(sx,27.0,lid_t/2+0.42)); set_material(cl,'black'); lid_local.append((f'outer_cam_{idx}', cl))
outer_led = transform(cylinder_z(0.8,0.3,sections=20), T(32.5, 27.0, lid_t/2+0.18)); set_material(outer_led,'orange'); lid_local.append(('outer_led', outer_led))
# subtle side recesses on lid sides
for side, sx in [('L', -W/2+0.8), ('R', W/2-0.8)]:
    recess = transform(rounded_box(1.4, 9.0, 3.8, 0.3, bevel=0.03, steps=6), T(sx, 10.0, 0.0))
    set_material(recess,'black2'); lid_local.append((f'lid_side_recess_{side}', recess))

# Apply lid transform around hinge axis. Local lid has hinge tangent near y = -D/2 + 6.8, z ~= -lid_t/2 + 4? easier: pivot by translating local so its rear-bottom edge at origin.
pivot_local = T(0, hinge_y+1.2, -lid_t/2+4.6)
# place pivot at world hinge position
lid_transform = T(0, 0, 0) @ T(0,0,0)
R_open = np.eye(4)
R_open[:3,:3] = Rx(math.radians(open_deg))[:3,:3]
# final transform formula: world = T(0, hinge_y, hinge_z) * Rx(open) * T(0, -(hinge_y+1.2), -(-lid_t/2+4.6)) ?
# Actually local meshes already positioned in lid-local coordinates. Move pivot to origin, rotate, move to world pivot.
lid_world = T(0, hinge_y, hinge_z) @ Rx(math.radians(open_deg)) @ T(0, -(hinge_y+1.2), -(-lid_t/2+4.6))
for name, mesh in lid_local:
    mesh = transform(mesh, lid_world)
    scene.add_geometry(mesh, geom_name=name)

# convert from mm to meters and orient for web: X right, Y up, Z toward viewer negative.
# Keep current axes; just scale to meters and add slight global rotation so default viewer looks natural? no.
for geom in scene.geometry.values():
    geom.apply_scale(0.001)

# Export
out_glb = OUT / 'Nintendo3DS_CleanInteractive.glb'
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
    'note': 'Clean assembled stylized Nintendo 3DS-style GLB; no broken texture atlas used.'
}
(OUT/'report.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
print(json.dumps(report, ensure_ascii=False, indent=2))
