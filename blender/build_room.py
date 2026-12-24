"""Build one Unshell practice room in Blender, bake its lighting and export a GLB.

Run headless:
  Blender --background --factory-startup --python build_room.py -- <room> <out_dir> [tex_size] [samples]

Coordinates in this file are three.js style: x right, y up, z toward the speaker.
The speaker stands at the origin looking down -z.  Blender gets (x, -z, y).
"""
import bpy, bmesh, math, json, sys, os, random
import numpy as np

argv = sys.argv[sys.argv.index('--') + 1:]
ROOM, OUT = argv[0], argv[1]
TEX = int(argv[2]) if len(argv) > 2 else 4096
SAMPLES = int(argv[3]) if len(argv) > 3 else 256
HERE = os.path.dirname(os.path.abspath(__file__))
SKY = os.path.join(HERE, '..', 'website', 'prototype', 'assets', 'rooms', ROOM + '-1.jpg')
random.seed(7)

# ---------------------------------------------------------------- scene
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
try:
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'METAL'
    prefs.get_devices()
    for d in prefs.devices:
        d.use = True
    scene.cycles.device = 'GPU'
except Exception as e:
    print('GPU setup failed, using CPU', e)
scene.cycles.samples = SAMPLES
scene.cycles.use_denoising = False
scene.cycles.max_bounces = 6
scene.cycles.diffuse_bounces = 4
scene.cycles.glossy_bounces = 1
scene.world = bpy.data.worlds.new('world')
scene.world.use_nodes = True

STATIC, VIEWS, LIGHTS = [], [], []


def lin(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(((v + .055) / 1.055) ** 2.4 if v > .04045 else v / 12.92 for v in c) + (1,)


def B(x, y, z):  # three -> blender
    return (x, -z, y)


# ---------------------------------------------------------------- materials
MATS = {}
# How each surface behaves in the headset, carried on the mesh: (polish 0..1, fine texture / 10).
# Fine texture: 1-3 wood grain along x, away, up; 4 floor boards; 5 carpet; 6 cloth; 7 painted wall
SURF = {}


def mat(name, color='#ffffff', rough=.6, metal=0., emit=None, strength=0., kind=None, c2=None, scale=1., along='y'):
    if name in MATS:
        return MATS[name]
    k = {'wood': {'x': 1, 'y': 2, 'z': 3}[along], 'planks': 4 if along == 'x' or name in ('vinyl', 'oak_floor') else 0, 'carpet': 5, 'noise': 6}.get(kind, 0)
    if name.startswith(('wall', 'ceiling')):
        k = 7
    if name in ('leaf', 'print') or name.startswith('arena') or name == 'deck':
        k = 0
    SURF[name] = (max(0., min(1., 1.15 - rough * 1.3)), k / 10)
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes['Principled BSDF']
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = min(metal, .45)
    bsdf.inputs['Base Color'].default_value = lin(color)
    if kind in ('wood', 'planks', 'noise', 'carpet'):
        N, K = nt.nodes.new, nt.links.new
        tc = N('ShaderNodeTexCoord')
        ramp = N('ShaderNodeValToRGB')
        ramp.color_ramp.elements[0].color = lin(color)
        ramp.color_ramp.elements[1].color = lin(c2 or color)
        ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[1].position = .35, .65
        out = ramp.outputs['Color']
        tx = N('ShaderNodeTexNoise')
        tx.inputs['Detail'].default_value = 8
        K(tx.outputs['Fac'], ramp.inputs['Fac'])
        if kind in ('wood', 'planks'):
            # long soft figure plus fine fibres, both stretched along the board
            def grain(node, across, length):
                mp = N('ShaderNodeMapping')
                mp.inputs['Scale'].default_value = [length if a == along else across for a in 'xyz']
                K(tc.outputs['Object'], mp.inputs['Vector'])
                K(mp.outputs['Vector'], node.inputs['Vector'])
            tx.inputs['Scale'].default_value = 1
            tx.inputs['Distortion'].default_value = .9
            grain(tx, 9 / scale ** .5, .55)
            fine = N('ShaderNodeTexNoise')
            fine.inputs['Scale'].default_value, fine.inputs['Detail'].default_value = 1, 4
            grain(fine, 95, 2.2)
            fr = N('ShaderNodeValToRGB')
            fr.color_ramp.elements[0].position, fr.color_ramp.elements[1].position = .3, .62
            fr.color_ramp.elements[0].color = (.62, .6, .58, 1)
            fr.color_ramp.elements[1].color = (1, 1, 1, 1)
            K(fine.outputs['Fac'], fr.inputs['Fac'])

            def times(a, b, f):
                m2 = N('ShaderNodeMix')
                m2.data_type, m2.blend_type = 'RGBA', 'MULTIPLY'
                m2.inputs[0].default_value = f
                K(a, m2.inputs[6]); K(b, m2.inputs[7])
                return m2.outputs[2]
            out = times(out, fr.outputs['Color'], .55)
            if kind == 'planks':
                mp = N('ShaderNodeMapping')
                mp.inputs['Rotation'].default_value = (0, 0, math.pi / 2)
                br = N('ShaderNodeTexBrick')
                br.offset = .37
                for k, v in (('Scale', 1), ('Brick Width', 1.7), ('Row Height', .17), ('Mortar Size', .003), ('Bias', 0)):
                    br.inputs[k].default_value = v
                br.inputs['Color1'].default_value, br.inputs['Color2'].default_value = (.74, .73, .72, 1), (1, 1, 1, 1)
                br.inputs['Mortar'].default_value = (.3, .27, .24, 1)
                K(tc.outputs['Object'], mp.inputs['Vector']); K(mp.outputs['Vector'], br.inputs['Vector'])
                out = times(out, br.outputs['Color'], .8)
        else:
            tx.inputs['Scale'].default_value = 60 * scale if kind == 'carpet' else 6 * scale
            K(tc.outputs['Object'], tx.inputs['Vector'])
        K(out, bsdf.inputs['Base Color'])
    if emit:
        bsdf.inputs['Emission Color'].default_value = lin(emit)
        bsdf.inputs['Emission Strength'].default_value = strength
    MATS[name] = m
    return m


def image_mat(name, path, strength=1.):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes['Principled BSDF']
    tex = nt.nodes.new('ShaderNodeTexImage')
    tex.image = bpy.data.images.load(path)
    nt.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    nt.links.new(tex.outputs['Color'], bsdf.inputs['Emission Color'])
    bsdf.inputs['Emission Strength'].default_value = strength
    return m


# ---------------------------------------------------------------- geometry helpers
def _finish(ob, m, static=True):
    if static:
        bpy.ops.object.select_all(action='DESELECT')
        ob.select_set(True)
        bpy.context.view_layer.objects.active = ob
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(38))
    ob.data.materials.append(m)
    (STATIC if static else VIEWS).append(ob)
    return ob


def box(w, h, d, x, y, z, m, ry=0., bevel=0.):
    bpy.ops.mesh.primitive_cube_add(size=1, location=B(x, y, z), rotation=(0, 0, ry))
    ob = bpy.context.object
    ob.scale = (w, d, h)
    if bevel:
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        mod = ob.modifiers.new('bev', 'BEVEL')
        mod.width = bevel
        mod.segments = 3
        bpy.ops.object.modifier_apply(modifier='bev')
    return _finish(ob, m)


def pad(w, h, d, x, y, z, m, ry=0., r=.035, bend=0., cuts=7):
    """A soft cushion: a rounded block, its sides curving forward by `bend`."""
    bpy.ops.mesh.primitive_cube_add(size=1, location=B(x, y, z), rotation=(0, 0, ry))
    ob = bpy.context.object
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=cuts, use_grid_fill=True)
    half = (w / 2, d / 2, h / 2)
    for v in bm.verts:
        p = [v.co[i] * 2 * half[i] for i in range(3)]
        q = [max(-half[i] + r, min(half[i] - r, p[i])) for i in range(3)]
        n = [p[i] - q[i] for i in range(3)]
        L = math.sqrt(sum(c * c for c in n)) or 1
        v.co = [q[i] + n[i] / L * (r if L > 1e-6 and any(abs(c) > 1e-6 for c in n) else 0) for i in range(3)]
        v.co.y -= bend * (v.co.x / half[0]) ** 2
    bm.to_mesh(ob.data)
    bm.free()
    return _finish(ob, m)


def mug(x, y, z, m, r=.038, h=.095, turn=0.):
    cyl(r * .86, h, x, y + h / 2, z, m, 28, r2=r)
    cyl(r * .86, .002, x, y + h + .0005, z, mat('coffee', '#2a1710', .12), 28)
    bpy.ops.mesh.primitive_torus_add(major_radius=.024, minor_radius=.0055, major_segments=18, minor_segments=8,
                                     location=B(x + math.cos(turn) * r * 1.05, y + h * .52, z + math.sin(turn) * r * 1.05), rotation=(math.pi / 2, 0, -turn))
    _finish(bpy.context.object, m)


def cyl(r, h, x, y, z, m, verts=32, r2=None):
    if r2 is None:
        bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, vertices=verts, location=B(x, y, z))
    else:
        bpy.ops.mesh.primitive_cone_add(radius1=r, radius2=r2, depth=h, vertices=verts, location=B(x, y, z))
    return _finish(bpy.context.object, m)


def sphere(r, x, y, z, m, sx=1, sy=1, sz=1):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=16, ring_count=10, location=B(x, y, z))
    ob = bpy.context.object
    ob.scale = (sx, sz, sy)
    return _finish(ob, m)


QROT = {'up': (0, 0, 0), 'down': (math.pi, 0, 0), '+z': (math.pi / 2, 0, 0), '-z': (math.pi / 2, 0, math.pi),
        '+x': (math.pi / 2, 0, math.pi / 2), '-x': (math.pi / 2, 0, -math.pi / 2)}


def quad(w, h, x, y, z, facing, m):
    """One-sided plane whose normal points along `facing` (three.js axes)."""
    bpy.ops.mesh.primitive_plane_add(size=1, location=B(x, y, z), rotation=QROT[facing])
    ob = bpy.context.object
    ob.scale = (w, h, 1)
    return _finish(ob, m)


def plane_view(w, h, x, y, z, ry, m):
    """A picture plane (window view, screen) facing +z rotated by ry; kept out of the bake atlas."""
    bpy.ops.mesh.primitive_plane_add(size=1, location=B(x, y, z), rotation=(math.pi / 2, 0, ry))
    ob = bpy.context.object
    ob.scale = (w, h, 1)
    ob.name = 'view'
    return _finish(ob, m, static=False)


def area(w, d, x, y, z, power, color='#fff4e8', rx=0., ry=0.):
    """Area light pointing down (rx tilts it)."""
    ld = bpy.data.lights.new('area', 'AREA')
    ld.shape = 'RECTANGLE'
    ld.size, ld.size_y = w, d
    ld.energy = power
    ld.color = lin(color)[:3]
    ob = bpy.data.objects.new('area', ld)
    ob.location = B(x, y, z)
    ob.rotation_euler = (rx, 0, ry)
    scene.collection.objects.link(ob)
    LIGHTS.append(ob)
    return ob


def spot(x, y, z, tx, ty, tz, power, color, size_deg=30, blend=.4):
    ld = bpy.data.lights.new('spot', 'SPOT')
    ld.energy = power
    ld.color = lin(color)[:3]
    ld.spot_size = math.radians(size_deg)
    ld.spot_blend = blend
    ld.shadow_soft_size = .3
    ob = bpy.data.objects.new('spot', ld)
    ob.location = B(x, y, z)
    scene.collection.objects.link(ob)
    tgt = bpy.data.objects.new('t', None)
    tgt.location = B(tx, ty, tz)
    scene.collection.objects.link(tgt)
    c = ob.constraints.new('TRACK_TO')
    c.target = tgt
    c.track_axis = 'TRACK_NEGATIVE_Z'
    c.up_axis = 'UP_Y'
    LIGHTS.append(ob)


def rot(lx, lz, ry):
    c, s = math.cos(ry), math.sin(ry)
    return lx * c + lz * s, -lx * s + lz * c


def part(kind, size, lx, ly, lz, ox, oz, ry, m, **kw):
    dx, dz = rot(lx, lz, ry)
    if kind == 'box':
        return box(*size, ox + dx, ly, oz + dz, m, ry=ry, **kw)
    if kind == 'pad':
        return pad(*size, ox + dx, ly, oz + dz, m, ry=ry, **kw)
    if kind == 'cyl':
        return cyl(*size, ox + dx, ly, oz + dz, m, **kw)


def face_origin(x, z):
    return math.atan2(-x, -z)


# ---------------------------------------------------------------- furniture
def office_chair(x, z, ry, y0=0., shell='#1d1f24', fabric='#2b2f38'):
    ms, mf, mm = mat('chair_shell', shell, .45), mat('chair_fabric', fabric, .9, kind='noise', c2='#363b46', scale=4), mat('chrome', '#c9ccd1', .25, .9)
    part('pad', (.53, .1, .51), 0, y0 + .49, 0, x, z, ry, mf, r=.045)
    part('pad', (.5, .66, .085), 0, y0 + .92, -.26, x, z, ry, mf, r=.04, bend=.05)
    part('box', (.2, .5, .025), 0, y0 + .8, -.325, x, z, ry, ms, bevel=.01)
    part('box', (.06, .06, .2), 0, y0 + .46, -.26, x, z, ry, ms, bevel=.01)
    for sd in (-1, 1):
        part('pad', (.075, .035, .3), sd * .3, y0 + .69, .02, x, z, ry, ms, r=.016, cuts=3)
        part('box', (.035, .23, .05), sd * .3, y0 + .57, -.02, x, z, ry, ms, bevel=.008)
        part('box', (.14, .03, .05), sd * .25, y0 + .455, -.02, x, z, ry, ms, bevel=.008)
    cyl(.028, .36, x, y0 + .27, z, mm, 20)
    cyl(.045, .2, x, y0 + .17, z, ms, 20)
    for i in range(5):
        a = ry + i * 2 * math.pi / 5
        dx, dz = math.sin(a) * .2, math.cos(a) * .2
        box(.045, .03, .4, x + dx, y0 + .065, z + dz, ms, ry=a, bevel=.01)
        cyl(.03, .04, x + dx * 1.9, y0 + .025, z + dz * 1.9, ms, 16)


def plain_chair(x, z, ry, y0=0., color='#3d4f7a'):
    mc, ml = mat('pchair_' + color, color, .55), mat('steel', '#55585e', .35, .7)
    part('pad', (.45, .045, .43), 0, y0 + .45, 0, x, z, ry, mc, r=.02, cuts=4)
    part('pad', (.45, .35, .035), 0, y0 + .74, -.215, x, z, ry, mc, r=.016, cuts=4, bend=.035)
    for lx, lz in ((-.19, .17), (.19, .17), (-.19, -.18), (.19, -.18)):
        part('cyl', (.013, .45), lx, y0 + .225, lz, x, z, ry, ml, verts=10)
    for lx in (-.17, .17):
        part('box', (.022, .34, .016), lx, y0 + .6, -.235, x, z, ry, ml)


def plant(x, z, h=1.3):
    pot = mat('pot', '#e6e1da', .5)
    leaf = mat('leaf', '#3f6e46', .7, kind='noise', c2='#5b8c5a', scale=3)
    cyl(.24, .5, x, .25, z, pot, 24, r2=.19)
    cyl(.2, .02, x, .49, z, mat('soil', '#2b2119', .95), 24)
    verts, faces = [], []
    n = 34
    for i in range(n):
        a = i * 2.4 + random.uniform(-.3, .3)          # golden-angle spread, so it looks full from everywhere
        up = random.uniform(.55, 1.) * (h - .45)
        out = random.uniform(.12, .5) * (1.25 - .5 * up / h)
        wide = random.uniform(.028, .05)
        base = len(verts)
        for k in range(8):
            t = k / 7
            rr = .03 + out * t ** 1.7
            yy = .48 + up * (t - .34 * t ** 3.2)
            ww = wide * math.sin(math.pi * min(1, .12 + t * .86)) ** .7
            for sd in (-1, 0, 1):
                lift = -.012 if sd == 0 else 0          # a fold down the middle of the leaf
                verts.append(B(x + math.cos(a) * rr - math.sin(a) * ww * sd, yy + lift, z + math.sin(a) * rr + math.cos(a) * ww * sd))
        for k in range(7):
            for c in (0, 1):
                q = base + k * 3 + c
                faces.append((q, q + 1, q + 4, q + 3))
    me = bpy.data.meshes.new('leaves')
    me.from_pydata(verts, [], faces)
    ob = bpy.data.objects.new('leaves', me)
    scene.collection.objects.link(ob)
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    mod = ob.modifiers.new('thick', 'SOLIDIFY')
    mod.thickness = .003
    bpy.ops.object.modifier_apply(modifier='thick')
    _finish(ob, leaf)


def laptop(x, y, z, ry):
    """An open laptop; ry is the way its user faces it from."""
    shell, dark = mat('laptop', '#b9bcc2', .35, .5), mat('keys', '#26282d', .7)
    part('box', (.32, .014, .22), 0, y + .007, 0, x, z, ry, shell, bevel=.004)
    part('box', (.28, .0016, .1), 0, y + .0146, -.035, x, z, ry, dark)
    part('box', (.1, .0012, .062), 0, y + .0144, .06, x, z, ry, mat('trackpad', '#a6a9b0', .3))
    part('box', (.32, .21, .007), 0, y + .117, -.1145, x, z, ry, shell, bevel=.003)
    part('box', (.312, .2, .001), 0, y + .117, -.1106, x, z, ry, mat('lid_edge', '#0c0d10', .15))
    part('box', (.296, .182, .001), 0, y + .118, -.11, x, z, ry, mat('laptop_screen', '#f2f6fc', .15, emit='#dfeaff', strength=.9))
    part('box', (.12, .018, .001), -.075, y + .185, -.1094, x, z, ry, mat('laptop_title', '#0066cc', .15, emit='#0a63c9', strength=.9))
    for i, wd in enumerate((.25, .21, .24)):
        part('box', (wd, .007, .001), -.135 + wd / 2, y + .15 - i * .022, -.1094, x, z, ry, mat('laptop_text', '#9aa7ba', .15, emit='#8b9ab0', strength=.7))


def ceiling_panels(xs, zs, y, w=1.2, d=.6, power=120):
    pm = mat('light_panel', '#ffffff', .3, emit='#fff7ec', strength=6)
    for x in xs:
        for z in zs:
            box(w + .07, .014, d + .07, x, y - .007, z, mat('panel_frame', '#dcd8d0', .45), bevel=.004)
            box(w, .024, d, x, y - .014, z, pm)
            area(w * .9, d * .9, x, y - .05, z, power)


def walls(w, d, h, z0, floor_m, wall_m, ceil_m, skip=()):
    zc = z0 - d / 2
    quad(w, d, 0, 0, zc, 'up', floor_m)
    quad(w, d, 0, h, zc, 'down', ceil_m)
    if 'left' not in skip:
        quad(d, h, -w / 2, h / 2, zc, '+x', wall_m)
    if 'right' not in skip:
        quad(d, h, w / 2, h / 2, zc, '-x', wall_m)
    if 'back' not in skip:
        quad(w, h, 0, h / 2, z0 - d, '+z', wall_m)
    quad(w, h, 0, h / 2, z0, '-z', wall_m)
    # skirting
    sk = mat('skirting', '#d9d3ca', .5)
    box(w, .08, .02, 0, .04, z0 - d + .01, sk)
    return zc


def window_wall(side, w, d, h, z0, sill=.45, head=2.75, mullion=1.4, view_strength=2.2):
    """Glazed wall on the left (-1) or right (+1) with a skyline view behind it."""
    x = side * (w / 2 + .05)
    zc = z0 - d / 2
    wm = mat('wall', '#ece8e2', .85)
    frame = mat('frame', '#3a3d42', .4, .6)
    box(.1, sill, d, x, sill / 2, zc, wm)
    box(.1, h - head, d, x, head + (h - head) / 2, zc, wm)
    n = int(d / mullion)
    for i in range(n + 1):
        box(.06, head - sill, .06, x - side * .02, (sill + head) / 2, z0 - .05 - i * (d - .1) / n, frame)
    box(.07, .06, d, x - side * .02, sill, zc, frame)
    box(.07, .06, d, x - side * .02, head, zc, frame)
    vm = image_mat('view_sky', SKY, view_strength)
    plane_view(d * 1.6, (head - sill) * 2.2, side * (w / 2 + 3.5), (sill + head) / 2 + .6, zc, -side * math.pi / 2, vm)
    # daylight coming in
    area(d * .9, head - sill, x - side * .3, (sill + head) / 2, zc, 900, '#eaf2ff', rx=0, ry=0)
    LIGHTS[-1].rotation_euler = (0, side * math.pi / 2, 0)
    LIGHTS[-1].data.size, LIGHTS[-1].data.size_y = head - sill, d * .9


SEATS = []


def seat(x, z, y0=0., ry=None):
    if ry is None:
        ry = face_origin(x, z)
    SEATS.append({'x': round(x, 3), 'y': round(y0, 3), 'z': round(z, 3), 'ry': round(ry, 4)})
    return ry


# ---------------------------------------------------------------- rooms
def boardroom():
    W, D, H, Z0 = 7, 10.5, 3.1, 1.6
    floor = mat('carpet', '#8d867c', .95, kind='carpet', c2='#9b9389')
    wall = mat('wall', '#ece8e2', .85)
    ceil = mat('ceiling', '#f7f5f2', .9)
    walls(W, D, H, Z0, floor, wall, ceil, skip=('left',))
    window_wall(-1, W, D, H, Z0)
    back = Z0 - D
    # walnut slat wall at the back
    slat = mat('walnut', '#4d3220', .5, kind='wood', c2='#79553a', along='z')
    for i in range(34):
        box(.12, H, .05, -W / 2 + .1 + i * .2, H / 2, back + .04, slat)
    # screen with a chart
    box(2.7, 1.55, .06, 0, 1.72, back + .12, mat('screen_bezel', '#111214', .3))
    box(2.6, 1.45, .01, 0, 1.72, back + .155, mat('screen', '#0c1440', .3, emit='#0c1440', strength=1))
    for i, (c, hh) in enumerate((('#8fcbff', .35), ('#8fcbff', .55), ('#2e90ff', .75), ('#2e90ff', .95))):
        box(.3, hh, .01, -.6 + i * .4, 1.2 + hh / 2, back + .162, mat('bar' + c + str(i), c, .5, emit=c, strength=2.5))
    box(1.6, .5, .45, 0, .25, back + .35, mat('credenza', '#2f2f33', .4), bevel=.01)
    # art on the right wall
    box(.04, 1.0, 1.6, W / 2 - .02, 1.6, -3.4, mat('frame_black', '#151515', .4))
    box(.02, .88, 1.48, W / 2 - .05, 1.6, -3.4, mat('mount', '#f6f7f8', .8))
    box(.02, .66, 1.24, W / 2 - .062, 1.6, -3.4, mat('print', '#12355f', .8, kind='noise', c2='#dbe9f7', scale=.22))
    # table
    top = mat('walnut_top', '#553522', .35, kind='wood', c2='#86603f', scale=.6)
    box(1.9, .06, 5.6, 0, .74, -3.6, top, bevel=.02)
    leg = mat('table_leg', '#2a2b2f', .35, .6)
    for zz in (-1.4, -5.8):
        box(1.2, .68, .08, 0, .37, zz, leg)
    paper = mat('paper', '#f6f5f4', .8)
    for i, zz in enumerate((-1.75, -1.75, -2.95, -2.95, -4.2, -4.2, -5.4, -5.4)):
        sd = -1 if i % 2 == 0 else 1
        if i in (1, 2, 5, 6):
            laptop(sd * .62, .77, zz, sd * math.pi / 2)
        else:
            box(.21, .006, .297, sd * .62, .773, zz, paper, ry=math.pi / 2 + random.uniform(-.2, .2))
            box(.012, .008, .14, sd * .46, .775, zz + .05, mat('pen', '#1b2a44', .4), ry=.5)
    glass = mat('glass_cup', '#f1f3f4', .18)
    for i in range(5):
        mug((.5 if i % 2 else -.5), .77, -2.3 - i * .78, glass, turn=i * 1.9)
    cyl(.15, .035, 0, .788, -3.6, mat('speakerphone', '#1b1c1f', .4), 48, r2=.13)
    cyl(.095, .004, 0, .807, -3.6, mat('speaker_mesh', '#2a2c31', .85, kind='noise', c2='#33363c', scale=9), 40)
    for zz in (-2.1, -5.1):
        box(.42, .003, .13, 0, .7705, zz, mat('hatch', '#1c1d20', .3), bevel=.001)
    # chairs
    spots = [(-1.25, -1.7), (1.25, -1.7), (-1.25, -2.95), (1.25, -2.95), (-1.25, -4.2), (1.25, -4.2), (0, -7.0), (-1.25, -5.45), (1.25, -5.45)]
    for x, z in spots:
        office_chair(x, z, seat(x, z))
    plant(W / 2 - .55, back + .6)
    plant(-W / 2 + .6, Z0 - .6, 1.1)
    ceiling_panels((-1.4, 1.4), (-1.2, -3.6, -6.0, -8.2), H, power=110)
    return {'span': None, 'eye': 1.62}


def classroom():
    W, D, H, Z0 = 11, 13, 4.2, 1.8
    floor = mat('vinyl', '#9d7f62', .7, kind='planks', c2='#bd9f80', scale=.5)
    wall = mat('wall_c', '#f1eee9', .85)
    walls(W, D, H, Z0, floor, wall, mat('ceiling', '#f7f5f2', .9), skip=('right',))
    window_wall(1, W, D, H, Z0, sill=1.0, head=3.4, mullion=1.6, view_strength=2.4)
    # acoustic panels on the left wall
    ac = mat('acoustic', '#cfc7bb', .95, kind='carpet', c2='#c3baad')
    for i in range(5):
        box(.05, 1.6, 1.8, -W / 2 + .03, 2.3, -1 - i * 2.3, ac)
    tier_m = mat('tier', '#836850', .7, kind='planks', c2='#a5886d', scale=.5, along='y')
    desk_m = mat('desk', '#bd9b74', .45, kind='wood', c2='#dcc09c', scale=.6, along='x')
    panel_m = mat('desk_front', '#e9e2d7', .6)
    cols = [-4.1, -3.2, -2.3, -1.4, 1.4, 2.3, 3.2, 4.1]
    rows = 5
    for r in range(rows):
        z, y = -2.4 - r * 1.3, r * .32
        if r:
            box(W, y, 1.3, 0, y / 2, z - .2, tier_m)
            box(W, .02, .04, 0, y + .01, z + .43, mat('nosing', '#6b5a48', .5))
        # long desk per side (aisle in the middle)
        for side in (-1, 1):
            cx = side * 2.75
            box(3.4, .04, .62, cx, y + .74, z + .48, desk_m, bevel=.01)
            box(3.4, .7, .03, cx, y + .37, z + .77, panel_m)
        order = sorted(cols, key=abs)
        for x in order:
            seat(x, z, y, 0.)
            plain_chair(x, z, 0., y)
    # front wall behind the speaker: whiteboard (visible when looking back is rare, still nice)
    box(4, 1.3, .04, 0, 1.6, Z0 - .02, mat('whiteboard', '#fbfbfb', .2))
    # rear wall clock and door
    box(1.0, 2.2, .06, W / 2 - 1.2, 1.1 + rows * .32, Z0 - D + .03, mat('door', '#7b5b3f', .5, kind='wood', c2='#8c6a4b', along='z'))
    cyl(.25, .04, -2, 2.9 + 1.2, Z0 - D + .03, mat('clock', '#ffffff', .4), 32)
    ceiling_panels((-3, 0, 3), (-1.6, -4.2, -6.8, -9.4), H, w=1.2, d=.6, power=140)
    return {'span': None, 'eye': 1.62}


def meeting():
    W, D, H, Z0 = 7, 8.4, 3.0, 1.6
    floor = mat('oak_floor', '#bda688', .55, kind='planks', c2='#dccab0', scale=.4)
    wall = mat('wall_m', '#f4f1ec', .85)
    walls(W, D, H, Z0, floor, wall, mat('ceiling', '#f7f5f2', .9), skip=('right',))
    window_wall(1, W, D, H, Z0, sill=.05, head=2.9, mullion=1.2, view_strength=2.0)
    back = Z0 - D
    # round table
    top = mat('table_white', '#f5f3ef', .35)
    cyl(1.26, .03, 0, .735, -2.6, top, 96, r2=1.3)
    cyl(1.3, .02, 0, .76, -2.6, top, 96)
    cyl(.08, .7, 0, .37, -2.6, mat('chrome', '#c9ccd1', .25, .9), 16)
    cyl(.5, .03, 0, .015, -2.6, mat('chrome', '#c9ccd1', .25, .9), 32)
    # screen on the back wall
    box(2.4, 1.36, .05, 0, 1.55, back + .04, mat('screen_bezel', '#111214', .3))
    box(1.08, 1.12, .01, -.58, 1.55, back + .07, mat('slideA', '#8fcbff', .5, emit='#8fcbff', strength=1.6))
    box(1.08, 1.12, .01, .58, 1.55, back + .07, mat('slideB', '#2e90ff', .5, emit='#2e90ff', strength=1.6))
    # whiteboard on the left wall with sticky notes
    box(.04, 1.2, 2.4, -W / 2 + .02, 1.5, -2.6, mat('whiteboard', '#fbfbfb', .2))
    for i in range(9):
        c = ('#f4f7fb', '#9fd0ff', '#5fa8f2')[i % 3]
        box(.01, .12, .12, -W / 2 + .045, 1.2 + (i // 3) * .25, -3.4 + (i % 3) * .3 + random.uniform(-.05, .05), mat('note' + c, c, .8))
    # laptops and cups on the table
    for a in (-57, 19, 95):
        r = math.radians(a)
        laptop(math.sin(r) * .95, .77, -2.6 - math.cos(r) * .95, -r)
    cup = mat('mug', '#02093a', .4)
    for a in (-40, 35):
        r = math.radians(a)
        mug(math.sin(r) * .45, .77, -2.6 - math.cos(r) * .45, cup, turn=a / 20)
    plant(-W / 2 + .7, back + .7, 1.5)
    plant(W / 2 - .7, back + .7, 1.2)
    # sofa nook at the back left
    sofa = mat('sofa', '#3f5a73', .9, kind='noise', c2='#47637c', scale=3)
    for i in (-1, 1):
        pad(.88, .2, .74, -1.9 + i * .445, .36, back + .57, sofa, r=.06)
        pad(.88, .46, .2, -1.9 + i * .445, .66, back + .24, sofa, r=.07)
    box(1.94, .24, .8, -1.9, .16, back + .53, sofa, bevel=.03)
    for i in (-1, 1):
        pad(.14, .52, .84, -1.9 + i * .97, .32, back + .53, sofa, r=.05)
    angles = (-95, -57, -19, 19, 57, 95)
    for a in angles:
        r = math.radians(a)
        x, z = 1.85 * math.sin(r), -2.6 - 1.85 * math.cos(r)
        office_chair(x, z, seat(x, z), shell='#2a2a2a', fabric='#4d6789')
    ceiling_panels((-1.2, 1.2), (-1.4, -3.8, -6.0), H, power=110)
    return {'span': None, 'eye': 1.62}


def stage():
    deck_h = 1.2
    dark = mat('arena_floor', '#14161f', .8, kind='noise', c2='#1b1e29', scale=2)
    wall = mat('arena_wall', '#10131f', .9)
    quad(44, 40, 0, 0, -12, 'up', dark)
    quad(40, 14, -22, 7, -12, '+x', wall)
    quad(40, 14, 22, 7, -12, '-x', wall)
    quad(44, 14, 0, 7, -32, '+z', wall)
    quad(44, 40, 0, 14, -12, 'down', mat('arena_ceiling', '#07080d', .9))
    # walls: tall sound panels with a thin line of light between groups
    rib, glow = mat('arena_rib', '#1a1e30', .75), mat('arena_line', '#5fa0ff', .4, emit='#3f86ff', strength=2.2)
    for side in (-1, 1):
        for i in range(24):
            box(.35 if i % 4 else .6, 9.5, 1.15, side * 21.8, 5.2, 3 - i * 1.4, rib, bevel=.02)
            if i % 4 == 2:
                box(.06, 7.5, .05, side * 21.55, 5, 3 - i * 1.4 + .7, glow)
    for i in range(30):
        box(1.2, 5.2, .3, -21 + i * 1.45, 10.2, -31.8, rib, bevel=.02)
    # lighting rigs hung over the crowd
    rig, can = mat('rig', '#4a5068', .4, .6), mat('fixture', '#141414', .5)
    lamp = mat('rig_lens', '#e6efff', .2, emit='#dce9ff', strength=9)
    for z in (-9, -17):
        w = 26 if z == -9 else 32
        for dz in (-.2, .2):
            for dy in (-.2, .2):
                bpy.ops.mesh.primitive_cylinder_add(radius=.03, depth=w, vertices=8, location=B(0, 8.6 + dy, z + dz), rotation=(0, math.pi / 2, 0))
                _finish(bpy.context.object, rig)
        n = int(w / .8)
        for i in range(n):
            for dz in (-.2, .2):
                bpy.ops.mesh.primitive_cylinder_add(radius=.016, depth=.8944, vertices=6, location=B(-w / 2 + .4 + i * .8, 8.6, z + dz), rotation=(0, (math.pi / 2 - .4636) * 1 if i % 2 else (math.pi / 2 + .4636), 0))
                _finish(bpy.context.object, rig)
        for i in range(9):
            x = (i - 4) * (w - 3) / 8
            cyl(.02, 5.2, x, 11.4, z, rig, 6)
            box(.1, .3, .1, x, 8.25, z, can)
            cyl(.17, .42, x, 7.95, z, can, 20, r2=.2)
            cyl(.15, .02, x, 7.735, z, lamp, 20)
    # balcony at the back
    bal = mat('balcony', '#1c1f2b', .7)
    box(44, .4, 6, 0, 5, -28.5, bal)
    box(44, 1.1, .1, 0, 5.75, -25.5, mat('balcony_front', '#242838', .6))
    for i in range(22):
        box(1.8, .8, .06, -21 + i * 2, 5.75, -25.42, mat('balcony_panel', '#20253a', .5), bevel=.02)
    box(44, .035, .05, 0, 5.12, -25.4, glow)
    cyl_rail = 6.42
    for i in range(23):
        box(.03, .3, .03, -22 + i * 2, 6.3, -25.5, rig)
    box(44, .04, .05, 0, cyl_rail, -25.5, rig)
    # stage deck
    deck = mat('deck', '#16181f', .6, kind='noise', c2='#1d2029', scale=4)
    box(18, deck_h, 8, 0, deck_h / 2, 1.6, mat('deck_side', '#0c0d12', .7))
    box(18, .04, 8, 0, deck_h + .02, 1.6, deck)
    box(18, .05, .05, 0, deck_h + .03, -2.38, mat('led_edge', '#cfe2ff', .3, emit='#bcd6ff', strength=6))
    # LED wall behind the performer
    box(14, 6, .2, 0, deck_h + 3.2, 5.4, mat('ledwall', '#0b2a6b', .4, emit='#1a3f9e', strength=.45))
    # barrier
    steel = mat('barrier', '#6b6f78', .4, .7)
    skin = mat('barrier_panel', '#2b2f3a', .5, .5)
    for i in range(18):
        box(.94, .92, .03, -8.5 + i, .56, -3.2, skin, bevel=.01)
        for y in (.3, .56, .82):
            box(.86, .03, .02, -8.5 + i, y, -3.18, steel)
    for i in range(19):
        box(.05, 1.06, .06, -9 + i, .53, -3.2, steel, bevel=.01)
    bpy.ops.mesh.primitive_cylinder_add(radius=.035, depth=18.1, vertices=16, location=B(0, 1.1, -3.2), rotation=(0, math.pi / 2, 0))
    _finish(bpy.context.object, steel)
    # speaker stacks
    sp = mat('speaker', '#0f1014', .6)
    grill = mat('grill', '#202228', .9, kind='carpet', c2='#2a2c33', scale=2)
    for side in (-1, 1):
        for k in range(3):
            box(1.3, .9, .9, side * 8.6, deck_h + .45 + k * .92, -1.6, sp, bevel=.02)
            box(1.15, .75, .01, side * 8.6, deck_h + .45 + k * .92, -2.06, grill)
    # truss
    truss = mat('truss', '#9aa0aa', .35, .8)
    for dz in (-.25, .25):
        for dy in (-.25, .25):
            box(18, .05, .05, 0, 7.5 + dy, -1.5 + dz, truss)
    for i in range(19):
        box(.04, .5, .5, -9 + i, 7.5, -1.5, truss)
    for side in (-1, 1):
        for dz in (-.25, .25):
            box(.05, 7.5, .05, side * 9, 3.75, -1.5 + dz, truss)
    # moving heads on the truss
    head = can
    lens = lamp
    for x in (-6, -3, 0, 3, 6):
        box(.4, .35, .4, x, 7.05, -1.5, head)
        cyl(.12, .02, x, 6.86, -1.5, lens, 16)
    # side screens
    for side in (-1, 1):
        box(.2, 3.4, 5.6, side * 12.5, 5.2, -5, mat('screen_bezel', '#111214', .3))
        box(.01, 3.1, 5.3, side * 12.38, 5.2, -5, mat('side_screen', '#04102e', .3, emit='#06143c', strength=.12))
        for i in range(27):
            u = (i - 13) / 13
            hh = .12 + 1.7 * (1 - u * u) ** 1.5 * (.35 + .65 * abs(math.sin(i * 1.9) * math.cos(i * .7)))
            box(.012, hh, .085, side * 12.37, 5.2, -5 + u * 2.2, mat('wave', '#dce9ff', .3, emit='#cfe1ff', strength=.55))
    # exit signs
    for x in (-18, 18):
        box(.6, .25, .05, x, 3, -31.8, mat('exit', '#0a7d3b', .4, emit='#29d17a', strength=6))
    # mic stand in front of the performer
    stand = mat('mic_stand', '#2b2b2e', .4, .7)
    cyl(.012, 1.05, .42, deck_h + .53, -.7, stand, 12)
    cyl(.16, .02, .42, deck_h + .01, -.7, stand, 24)
    sphere(.028, .42, deck_h + 1.08, -.66, mat('mic_head', '#8a8d93', .3, .8))
    # monitor wedge on the floor of the stage
    box(.7, .32, .45, 0, deck_h + .16, -1.6, sp, ry=0, bevel=.02)
    # lighting: key on the performer, washes on the crowd, house glow
    spot(0, 7.4, -1.5, 0, deck_h, 0, 3000, '#fff4e6', 28)
    for x in (-6, -3, 3, 6):
        spot(x, 7.4, -1.5, x * 1.4, 0, -14, 5200, '#2f74ff' if abs(x) == 6 else '#dfe9ff', 34)
    for z in (-9, -17):
        for i in (0, 2, 4, 6, 8):
            x = (i - 4) * ((26 if z == -9 else 32) - 3) / 8
            spot(x, 7.6, z, x * .9, 0, z - 2.5, 1500, '#4c8dff' if i % 4 else '#e2ecff', 40)
    for side in (-1, 1):
        area(1, 26, side * 21, .3, -12, 500, '#2f6bff', side * -90)
    area(30, 20, 0, 13.5, -14, 1500, '#5b74c8')
    scene.world.node_tree.nodes['Background'].inputs['Color'].default_value = lin('#05081f')
    scene.world.node_tree.nodes['Background'].inputs['Strength'].default_value = .3
    return {'span': [-.95, .95], 'eye': 1.62 + deck_h, 'deck': deck_h}


BUILD = {'boardroom': boardroom, 'classroom': classroom, 'meeting': meeting, 'stage': stage}
info = BUILD[ROOM]()
if ROOM != 'stage':
    scene.world.node_tree.nodes['Background'].inputs['Color'].default_value = lin('#cfd6df')
    scene.world.node_tree.nodes['Background'].inputs['Strength'].default_value = .25

# ---------------------------------------------------------------- join and unwrap
bpy.ops.object.select_all(action='DESELECT')
for ob in STATIC:
    ob.select_set(True)
bpy.context.view_layer.objects.active = STATIC[0]
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
bpy.ops.object.join()
room = bpy.context.object
room.name = ROOM
me = room.data
bm = bmesh.new()
bm.from_mesh(me)
bm.normal_update()
hidden = [f for f in bm.faces if f.normal.z < -.9 and f.calc_center_median().z < .02]
bmesh.ops.delete(bm, geom=hidden, context='FACES')
bm.to_mesh(me)
bm.free()
for uv in list(me.uv_layers):
    me.uv_layers.remove(uv)
uv = me.uv_layers.new(name='bake')
me.uv_layers.active = uv
bpy.ops.object.mode_set(mode='EDIT')
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=.0015, area_weight=0, scale_to_bounds=False)
bpy.ops.uv.pack_islands(margin=.0015, rotate=True)
bpy.ops.object.mode_set(mode='OBJECT')
print('faces', len(me.polygons))
ca = me.color_attributes.new('surf', 'FLOAT_COLOR', 'CORNER')
kinds = [(*SURF.get(m.name if m else '', (0., 0.)), 0., 1.) for m in me.materials]
buf = np.empty((len(me.loops), 4), np.float32)
for p_ in me.polygons:
    buf[p_.loop_start:p_.loop_start + p_.loop_total] = kinds[p_.material_index]
ca.data.foreach_set('color', buf.ravel())
me.color_attributes.active_color = ca
me.color_attributes.render_color_index = 0

# ---------------------------------------------------------------- bake
img = bpy.data.images.new(ROOM + '_bake', TEX, TEX, float_buffer=True, alpha=False)
for m in me.materials:
    if m is None:
        continue
    n = m.node_tree.nodes.new('ShaderNodeTexImage')
    n.image = img
    m.node_tree.nodes.active = n
bs = scene.render.bake
bs.margin = 12
bpy.ops.object.select_all(action='DESELECT')
room.select_set(True)
bpy.context.view_layer.objects.active = room
import time


def run_bake(kind, direct, indirect, color, samples):
    scene.cycles.samples = samples
    bs.use_pass_direct, bs.use_pass_indirect, bs.use_pass_color = direct, indirect, color
    t = time.time()
    bpy.ops.object.bake(type=kind, margin=12, use_clear=True)
    print('bake', kind, 'seconds', round(time.time() - t, 1))
    px = np.empty(TEX * TEX * 4, np.float32)
    img.pixels.foreach_get(px)
    return px.reshape(TEX, TEX, 4)[..., :3].copy()


def blur(a, r):
    k = np.exp(-np.arange(-2 * r, 2 * r + 1) ** 2 / (2 * (r / 1.5) ** 2)).astype(np.float32)
    k /= k.sum()
    for ax in (0, 1):
        pad = [(0, 0)] * 3
        pad[ax] = (2 * r, 2 * r)
        p = np.pad(a, pad, mode='edge')
        out = np.zeros_like(a)
        for i, w in enumerate(k):
            out += w * (p[i:i + a.shape[0]] if ax == 0 else p[:, i:i + a.shape[1]])
        a = out
    return a


light = blur(run_bake('DIFFUSE', True, True, False, SAMPLES), 2)
albedo = run_bake('DIFFUSE', False, False, True, 8)
emit = run_bake('EMIT', False, False, False, 1)
px = (albedo * light + emit).reshape(-1, 3)
lum = px @ np.array([.2126, .7152, .0722], np.float32)
target = .62 if ROOM != 'stage' else .2
ref = np.percentile(lum[lum > 1e-4], 92) if (lum > 1e-4).any() else 1
if ROOM == 'stage':  # a dark hall: set the exposure by the lit surfaces, and keep lamps their own colour instead of clipping
    lit = (albedo * light).reshape(-1, 3)
    glow_ = emit.reshape(-1, 3)
    l2 = lit @ np.array([.2126, .7152, .0722], np.float32)
    ok = (l2 > 1e-4) & (glow_.max(1) < 1e-3)
    ref = np.percentile(l2[ok], 92)
    glow_ = glow_ / np.maximum(1, glow_.max(1, keepdims=True))
    px = lit + glow_ * ref / target
    print('stage exposure', ref)
px *= target / max(ref, 1e-4)
px = px / (1 + px * .18) * 1.18  # gentle shoulder
px = np.clip(px, 0, 1)
srgb = np.where(px <= .0031308, px * 12.92, 1.055 * np.power(px, 1 / 2.4) - .055)
out = bpy.data.images.new(ROOM + '_lightmap', TEX, TEX, alpha=False)
out.colorspace_settings.name = 'sRGB'
buf = np.ones((TEX * TEX, 4), np.float32)
buf[:, :3] = srgb
out.pixels.foreach_set(buf.ravel())
os.makedirs(OUT, exist_ok=True)
jpg = os.path.join(OUT, ROOM + '.jpg')
out.filepath_raw = jpg
out.file_format = 'JPEG'
scene.render.image_settings.quality = 86
out.save()

# ---------------------------------------------------------------- swap to the baked material and export
baked = bpy.data.materials.new(ROOM + '_baked')
baked.use_nodes = True
bsdf = baked.node_tree.nodes['Principled BSDF']
tn = baked.node_tree.nodes.new('ShaderNodeTexImage')
tn.image = bpy.data.images.load(jpg)
baked.node_tree.links.new(tn.outputs['Color'], bsdf.inputs['Base Color'])
me.materials.clear()
me.materials.append(baked)
for p in me.polygons:
    p.material_index = 0

bpy.ops.object.select_all(action='DESELECT')
room.select_set(True)
for v in VIEWS:
    v.select_set(True)
glb = os.path.join(OUT, ROOM + '.glb')
bpy.ops.export_scene.gltf(filepath=glb, export_format='GLB', use_selection=True, export_apply=True,
                          export_image_format='JPEG', export_jpeg_quality=84, export_lights=False, export_cameras=False, export_vertex_color='ACTIVE')
with open(os.path.join(OUT, ROOM + '.json'), 'w') as f:
    json.dump({'seats': SEATS, **info}, f)
if '--keep' in argv:
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(HERE, ROOM + '.blend'))
print('DONE', ROOM, os.path.getsize(glb) // 1024, 'KB', len(SEATS), 'seats')
