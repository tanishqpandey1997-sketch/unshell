"""Unshell miniatures: white and blue rooms, level staircase and path objects.
Run: Blender -b -P minis.py -- <out dir> [quick]
Speaker figures are blue, audience figures are white. A figure echoes the logo: a rounded body and a dot."""
import bpy, math, sys, os
from mathutils import Vector
OUT = sys.argv[sys.argv.index('--') + 1]; QUICK = 'quick' in sys.argv
os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
pi = math.pi

def mat(name, hexc, rough=.55):
    m = bpy.data.materials.new(name); m.use_nodes = True
    c = [int(hexc[i:i+2], 16) / 255 for i in (0, 2, 4)]
    c = [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c]
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = rough
    return m
WHITE, SOFT, GREY = mat('white', 'f4f5f8'), mat('soft', 'dde2ea'), mat('grey', 'c9cdd6')
BLUE, TINT, INK = mat('blue', '0066cc', .38), mat('tint', 'cfe4fa'), mat('ink', '2b3242', .4)
cache = {}

def link(name, mesh, m, loc=(0, 0, 0), rot=(0, 0, 0), parent=None, scale=(1, 1, 1)):
    o = bpy.data.objects.new(name, mesh); COL.objects.link(o)
    o.location, o.rotation_euler, o.scale = loc, rot, scale
    if m and not mesh.materials: mesh.materials.append(m)
    if parent: o.parent = parent
    return o
def empty(name, loc=(0, 0, 0), rot=(0, 0, 0), parent=None):
    o = bpy.data.objects.new(name, None); COL.objects.link(o)
    o.location, o.rotation_euler = loc, rot
    if parent: o.parent = parent
    return o
def grab(key, build):
    """Build a mesh with operators once, apply its modifiers, reuse it."""
    if key not in cache:
        build(); o = bpy.context.object
        for p in o.data.polygons: p.use_smooth = True
        dg = bpy.context.evaluated_depsgraph_get()
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); me.name = str(key)
        bpy.data.objects.remove(o); cache[key] = me
    return cache[key]
def box(m, size, loc=(0, 0, 0), rot=(0, 0, 0), parent=None, r=.03, name='box'):
    def b():
        bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object
        o.scale = size; bpy.ops.object.transform_apply(scale=True)
        v = o.modifiers.new('b', 'BEVEL'); v.width = min(r, min(size) * .49); v.segments = 3; v.harden_normals = True
    return link(name, grab(('box', m.name, *size, r), b), m, loc, rot, parent)
def cyl(m, rad, h, loc=(0, 0, 0), rot=(0, 0, 0), parent=None, r=.02, r2=None, n=40, name='cyl'):
    def b():
        bpy.ops.mesh.primitive_cone_add(vertices=n, radius1=rad, radius2=rad if r2 is None else r2, depth=h); o = bpy.context.object
        v = o.modifiers.new('b', 'BEVEL'); v.width = min(r, h * .45); v.segments = 3; v.harden_normals = True; v.angle_limit = .8; v.limit_method = 'ANGLE'
    return link(name, grab(('cyl', m.name, rad, h, r, r2, n), b), m, loc, rot, parent)
def ball(m, rad, loc=(0, 0, 0), parent=None, name='ball', scale=(1, 1, 1), seg=28):
    return link(name, grab(('ball', m.name, rad, seg), lambda: bpy.ops.mesh.primitive_uv_sphere_add(radius=rad, segments=seg, ring_count=seg // 2)), m, loc, (0, 0, 0), parent, scale)
def torus(m, R, r, loc=(0, 0, 0), rot=(0, 0, 0), parent=None, scale=(1, 1, 1)):
    return link('torus', grab(('tor', m.name, R, r), lambda: bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=40, minor_segments=14)), m, loc, rot, parent, scale)
def lathe(m, key, prof, parent, loc=(0, 0, 0), n=32, name='body'):
    k = ('lathe', m.name, key)
    if k not in cache:
        vs, fs = [], []
        for r, z in prof:
            for i in range(n): a = 2 * pi * i / n; vs.append((r * math.cos(a), r * math.sin(a), z))
        for j in range(len(prof) - 1):
            for i in range(n): fs.append((j*n+i, j*n+(i+1) % n, (j+1)*n+(i+1) % n, (j+1)*n+i))
        fs.append(tuple(reversed(range(n)))); fs.append(tuple((len(prof)-1)*n+i for i in range(n)))
        me = bpy.data.meshes.new(str(key)); me.from_pydata(vs, [], fs); me.validate()
        for p in me.polygons: p.use_smooth = True
        cache[k] = me
    return link(name, cache[k], m, loc, (0, 0, 0), parent)
def body_profile(h, base, shoulder):
    """A soft bell: slim at the foot, round at the shoulders."""
    p = [(base * .8, 0), (base * .95, .012), (base, .04)]
    for i in range(1, 9): t = i / 9; p.append((base + (shoulder - base) * (t ** 1.3), .04 + (h - shoulder - .04) * t))
    for i in range(0, 9): a = i / 8 * pi / 2 * .98; p.append((shoulder * math.cos(a), h - shoulder * .8 + shoulder * .8 * math.sin(a)))
    return p
def figure(name, loc, ry, m, parent, standing=False):
    """ry = direction it faces. Local +Y is forward. Parts: body, head, arm (pivot at the shoulder)."""
    g = empty(name, loc, (0, 0, ry), parent)
    h, sh = (1.02, .215) if standing else (.6, .205)
    lathe(m, 'stand' if standing else 'sit', body_profile(h, .15 if standing else .19, sh), g, name=name + '_body')
    ball(m, .165, (0, .015, h + .185), g, name + '_head')
    arm = empty(name + '_arm', (sh * .9, 0, h - .16), (0, 0, 0), g)
    def a(): bpy.ops.mesh.primitive_uv_sphere_add(radius=.058, segments=18, ring_count=10); o = bpy.context.object; [setattr(v.co, 'z', v.co.z - (.3 if v.co.z < 0 else 0)) for v in o.data.vertices]
    link(name + '_armm', grab(('arm', m.name), a), m, (0, 0, 0), (0, 0, 0), arm)
    return g
def chair(loc, ry, parent):
    g = empty('chair', loc, (0, 0, ry), parent)
    box(SOFT, (.5, .48, .09), (0, 0, .4), parent=g, r=.04); box(SOFT, (.5, .08, .52), (0, -.25, .68), (.1, 0, 0), g, r=.04)
    cyl(GREY, .035, .36, (0, 0, .2), parent=g); cyl(GREY, .2, .04, (0, 0, .03), parent=g)
def seat(n, x, y, ry, parent, z=0): chair((x, y, z), ry, parent); figure(f'P{n}', (x, y, z + .45), ry, WHITE, parent)
def face(x, y, tx, ty): return math.atan2(-(tx - x), ty - y)
def plinth(g, w=6.2, d=4.4): box(SOFT, (w, d, .26), (0, 0, -.13), parent=g, r=.1, name='plinth')
def walls(g, w=6.2, d=4.4, h=2.1):
    box(WHITE, (w - .16, .14, h), (0, d / 2 - .15, h / 2), parent=g, r=.05)
    box(WHITE, (.14, d - .16, h), (-w / 2 + .15, 0, h / 2), parent=g, r=.05)
def window(g, x, z=1.25, w=1, h=1.1, y=2.0):
    box(GREY, (w + .12, .05, h + .12), (x, y - .02, z), parent=g, r=.02); box(TINT, (w, .06, h), (x, y - .03, z), parent=g, r=.02)
    box(WHITE, (.05, .08, h), (x, y - .04, z), parent=g, r=.01)
def screen(g, y=0, w=1.9, h=1.1, z=1.3, bars=True):
    box(INK, (.07, w + .12, h + .12), (-2.86, y, z), parent=g, r=.03); box(BLUE, (.08, w, h), (-2.845, y, z), parent=g, r=.02)
    if bars:
        for i in range(4): box(WHITE, (.05, .2, .18 + i * .19), (-2.8, y - .5 + i * .33, z - .42 + (.18 + i * .19) / 2), parent=g, r=.02)
def plant(g, x, y):
    cyl(WHITE, .13, .3, (x, y, .15), parent=g, r2=.17)
    for i in range(7):
        a = i * 2.4; ball(TINT, .13, (x + .12 * math.cos(a), y + .12 * math.sin(a), .42 + .055 * i), g, scale=(.75, .75, 1.35), seg=16)

def boardroom(g):
    plinth(g); walls(g); screen(g)
    for x in (-.9, .5, 1.9): window(g, x)
    box(WHITE, (3.1, 1.15, .1), (.75, -.1, .74), parent=g, r=.045)
    for x in (-.4, 1.9): box(GREY, (.2, .7, .68), (x, -.1, .35), parent=g, r=.05)
    n = 0
    for x in (-.2, .75, 1.7):
        for y, r in ((.95, pi), (-1.15, 0)):
            seat(n, x, y, r, g); n += 1
            box(SOFT, (.22, .3, .015), (x, -.1 + (.36 if y > 0 else -.36), .8), parent=g, r=.005)
    seat(n, 2.72, -.1, pi / 2, g)
    figure('YOU', (-1.75, -.1, 0), -pi / 2, BLUE, g, True); plant(g, 2.7, 1.65)
def classroom(g):
    plinth(g); walls(g); screen(g, 0, 2.5, 1.15, 1.3, False)
    for i, w in enumerate((1.5, 1.05, .7)): box(WHITE, (.05, w, .07), (-2.8, (2.0 - w) / 2, 1.62 - i * .24), parent=g, r=.02)
    for x in (.3, 1.75): window(g, x, 1.5, 1.1, .75)
    box(WHITE, (.4, .62, .95), (-1.15, -1.15, .48), parent=g, r=.06)
    n = 0
    for t in range(3):
        z, x = .26 * t, .15 + t * 1.12
        if t: box(WHITE if t % 2 else SOFT, (3.0 - (x - .42), 3.9, .26), ((x - .42 + 3.0) / 2, -.12, z - .13), parent=g, r=.04)
        for y in (-1.45, -.5, .45, 1.35):
            seat(n, x + .28, y, pi / 2, g, z); n += 1
        box(WHITE, (.34, 3.5, .07), (x - .18, -.05, z + .72), parent=g, r=.03); box(GREY, (.05, 3.3, .6), (x - .25, -.05, z + .36), parent=g, r=.02)
    figure('YOU', (-1.6, -.1, 0), -pi / 2, BLUE, g, True)
def meeting(g):
    plinth(g); walls(g); screen(g, 0, 1.6, .95)
    for x in (-.6, 1.5): window(g, x, 1.25, 1.5)
    cyl(WHITE, 1.02, .1, (.9, -.1, .74), parent=g, r=.04, n=72); cyl(GREY, .12, .68, (.9, -.1, .36), parent=g); cyl(GREY, .5, .05, (.9, -.1, .03), parent=g)
    for i, a in enumerate((118, 62, 4, -58, -114)):
        a = math.radians(a); x, y = .9 + 1.5 * math.cos(a), -.1 + 1.5 * math.sin(a); seat(i, x, y, face(x, y, .9, -.1), g)
    for a in (.8, 2.5, 4.2): cyl(BLUE if a == 2.5 else SOFT, .055, .12, (.9 + .6 * math.cos(a), -.1 + .6 * math.sin(a), .85), parent=g)
    figure('YOU', (-1.45, -.1, 0), -pi / 2, BLUE, g, True); plant(g, 2.7, 1.65); plant(g, -2.45, -1.75)
def stage(g):
    plinth(g); box(WHITE, (2.0, 4.1, .42), (-1.98, 0, .2), parent=g, r=.06); box(WHITE, (.14, 4.1, 2.75), (-2.93, 0, 1.4), parent=g, r=.05)
    for i in range(7): h = .35 + 1.2 * abs(math.sin(i * 1.15 + .5)); box(BLUE, (.06, .26, h), (-2.83, -1.35 + i * .45, 1.6), parent=g, r=.03)
    for y in (-1.85, 1.85): box(INK, (.42, .42, .95), (-1.3, y, .9), parent=g, r=.05); cyl(GREY, .14, .03, (-1.07, y, 1.1), (0, pi / 2, 0), g); cyl(GREY, .1, .03, (-1.07, y, .72), (0, pi / 2, 0), g); cyl(GREY, .045, 2.9, (-1.75, y * 1.06, 1.6), parent=g)
    box(GREY, (.09, 4.0, .09), (-1.75, 0, 3.02), parent=g, r=.03)
    for y in (-1.2, -.4, .4, 1.2): cyl(INK, .09, .24, (-1.7, y, 2.86), (0, -.5, 0), g, r2=.13)
    figure('YOU', (-1.75, 0, .41), -pi / 2, BLUE, g, True)
    cyl(INK, .017, 1.02, (-1.38, 0, .92), parent=g); cyl(INK, .14, .03, (-1.38, 0, .43), parent=g); ball(INK, .06, (-1.4, 0, 1.46), g)
    n = 0
    for r in range(5):
        for k in range(6 if r % 2 else 5):
            x = -.35 + r * .72; y = (k - (2.5 if r % 2 else 2)) * .7 + .08 * math.sin(n * 2.3)
            figure(f'P{n}', (x, y, 0), pi / 2, WHITE, g, False).scale = (1, 1, 1.18 + .1 * math.sin(n * 1.7)); n += 1

def briefcase(g):
    box(WHITE, (1.5, .5, 1.05), (0, 0, .55), parent=g, r=.14); box(BLUE, (1.54, .54, .16), (0, 0, .66), parent=g, r=.05)
    box(WHITE, (.26, .6, .26), (0, 0, .66), parent=g, r=.06); torus(BLUE, .27, .055, (0, 0, 1.06), (pi / 2, 0, 0), g)
def cap(g):
    cyl(WHITE, .5, .42, (0, 0, .42), parent=g, r=.06, r2=.52); box(BLUE, (1.35, 1.35, .1), (0, 0, .7), (0, 0, pi / 4), g, r=.04)
    ball(WHITE, .07, (0, 0, .78), g, scale=(1, 1, .6)); box(WHITE, (.035, .78, .035), (.27, -.27, .77), (0, 0, pi / 4), g, r=.015)
    cyl(WHITE, .018, .42, (.55, -.55, .56), parent=g); cyl(WHITE, .075, .22, (.55, -.55, .3), parent=g, r2=.04)
def board(g):
    box(WHITE, (1.7, .12, 1.15), (0, 0, .82), parent=g, r=.06); box(BLUE, (1.5, .1, .95), (0, -.03, .82), parent=g, r=.03)
    for i, w in enumerate((.95, .7, .45)): box(WHITE, (w, .04, .07), (-.55 + w / 2, -.08, 1.07 - i * .22), parent=g, r=.02)
    for x in (-.55, .55): box(GREY, (.09, .09, .34), (x, 0, .14), parent=g, r=.03); box(GREY, (.12, .6, .07), (x, 0, .02), parent=g, r=.03)
    box(WHITE, (1.2, .2, .05), (0, -.12, .28), parent=g, r=.02)
def micro(g):
    h = empty('mic', (0, 0, .78), (0, .5, 0), g)
    cyl(BLUE, .12, .95, (0, 0, -.28), parent=h, r=.05, r2=.2); cyl(WHITE, .25, .11, (0, 0, .22), parent=h, r=.04); ball(WHITE, .33, (0, 0, .47), h)
    for a in (-.5, 0, .5): torus(GREY, .33 * math.cos(a), .012, (0, 0, .47 + .33 * math.sin(a)), parent=h)
    for k in range(4): torus(GREY, .33, .01, (0, 0, .47), (pi / 2, 0, k * pi / 4), h)
    box(WHITE, (.07, .05, .18), (0, -.175, -.1), parent=h, r=.02)
def stairs(g):
    n = 0
    for i, crowd in enumerate((2, 4, 8, 14)):
        x, h = (i - 1.5) * 2.5, .35 + i * .55
        box(SOFT, (2.42, 2.3, h), (x, 0, h / 2), parent=g, r=.09)
        figure(f'YOU{i}', (x - .72, -.45, h), -pi / 2 + .35, BLUE, g, True).scale = (.92, .92, .92)
        for k in range(crowd):
            c = 2 if crowd <= 8 else 3; col, row = k % c, k // c
            if crowd <= 4: c = 2
            px = x + .12 + col * (.46 if c == 2 else .36) + (.1 if row % 2 else 0); py = -.72 + row * (.5 if crowd <= 8 else .4)
            f = figure(f'Q{n}', (px, py, h), pi / 2 - .2, WHITE, g); n += 1; f.scale = (.78,) * 3 if crowd <= 8 else (.68,) * 3

THINGS = dict(boardroom=boardroom, classroom=classroom, meeting=meeting, stage=stage, work=briefcase, student=cap, teacher=board, artist=micro, stairs=stairs)
ROOTS = {}
for nm, fn in THINGS.items():
    COL = bpy.data.collections.new(nm); sc.collection.children.link(COL)
    bpy.context.view_layer.active_layer_collection = bpy.context.view_layer.layer_collection
    ROOTS[nm] = empty(nm); fn(ROOTS[nm])

# ---------- Export for the browser ----------
def export(names, file):
    for c in sc.collection.children: 
        for o in c.objects: o.select_set(c.name in names)
    bpy.ops.export_scene.gltf(filepath=f'{OUT}/{file}', export_format='GLB', use_selection=True, export_apply=False, export_texcoords=False, export_animations=False, export_yup=True)
for r in ('boardroom', 'classroom', 'meeting', 'stage'): export([r], r + '.glb')
export(['work', 'student', 'teacher', 'artist'], 'objects.glb')

# ---------- Stills ----------
sc.render.engine = 'CYCLES'; sc.cycles.samples = 24 if QUICK else 160; sc.cycles.use_denoising = True
try:
    pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'METAL'; pr.get_devices()
    for d in pr.devices: d.use = True
    sc.cycles.device = 'GPU'
except Exception as e: print('CPU', e)
sc.view_settings.view_transform = 'Standard'; sc.render.film_transparent = True
sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = (.86, .92, 1, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .55
def area(loc, size, e, target=(0, 0, .5)):
    l = bpy.data.lights.new('a', 'AREA'); l.energy, l.size = e, size; o = bpy.data.objects.new('a', l); sc.collection.objects.link(o)
    o.location = loc; o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return o
key = area((4, -6, 9), 4, 820); fill = area((-7, -5, 4), 6, 150)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
bpy.ops.mesh.primitive_plane_add(size=60); fl = bpy.context.object; fl.is_shadow_catcher = True
def shoot(nm, loc, target, res, lens=None, ortho=None, floor=0, power=1):
    for c in sc.collection.children: c.hide_render = c.name != nm
    fl.location.z = floor; key.data.energy = 820 * power; fill.data.energy = 150 * power
    cam.location = loc; cam.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    cam.data.type = 'ORTHO' if ortho else 'PERSP'
    if ortho: cam.data.ortho_scale = ortho
    else: cam.data.lens = lens
    k = .5 if QUICK else 1; sc.render.resolution_x, sc.render.resolution_y = int(res[0] * k), int(res[1] * k)
    sc.render.filepath = f'{OUT}/{nm}.png'; bpy.ops.render.render(write_still=True)
for r in ('boardroom', 'classroom', 'meeting', 'stage'): shoot(r, (5.2, -9.2, 6.6), (0, 0, .8 if r == 'stage' else .55), (1600, 1100), 44 if r == 'stage' else 50, floor=-.26, power=.74)
for r in ('work', 'student', 'teacher', 'artist'): shoot(r, (2.2, -4.6, 2.6), (0, 0, .62), (480, 400), 72, power=.36)
shoot('stairs', (0, -14, 6.2), (0, 0, 1.15), (2200, 820), ortho=10.4, power=.62)
bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/minis.blend')
