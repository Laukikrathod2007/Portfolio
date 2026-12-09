"""Hyō, the ice bird: an original design, built entirely by script in Blender.

Run (no UI needed):
  "C:\\Program Files\\Blender Foundation\\Blender 5.2\\blender.exe" -b --factory-startup -P scripts/blender/ice_bird.py

Writes to models-raw/:
  ice.blend              open and edit in Blender
  ice.glb                raw export; then `node scripts/models.mjs ice.glb`
  ice-preview-*.png      Eevee renders in the ice world's light

How it's made
  * Body, head, beak and wing leading edges are lofted cross-sections, subdivided
    and smooth-shaded, so the silhouette reads as one bird.
  * Wings are five overlapping feather layers (primaries, secondaries, greater,
    median and lesser coverts) instead of separate spikes. Each feather is a
    cambered, drooping card with a rachis and an asymmetric vane.
  * Colour lives in vertex colours (exports to glTF with no textures): dark back,
    pale belly, an ink eye-stripe, frost-white feather tips with a faint glow.
  * Skin weights come from position, so the wing bends smoothly at the elbow.
  * One action, "fly": a 1 s loop with a faster downstroke and the hand folding
    back on the upstroke.

Conventions: the bird faces -Y in Blender (glTF +Z), wingspan on X.
"""
import math
import os
import random

import bpy
from mathutils import Matrix, Quaternion, Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'models-raw')
os.makedirs(OUT, exist_ok=True)
random.seed(7)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = 24
scene.frame_start, scene.frame_end = 1, 25


# ================================================================ colour
def lin(hex_):
    h = hex_.lstrip('#')
    out = []
    for i in (0, 2, 4):
        c = int(h[i:i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return out


def mix(a, b, t):
    t = max(0.0, min(1.0, t))
    return [a[i] + (b[i] - a[i]) * t for i in range(3)]


def scale(c, k):
    return [min(1.0, x * k) for x in c]


def ramp(x, a, b):
    return max(0.0, min(1.0, (x - a) / (b - a)))


def smooth(t):
    return t * t * (3 - 2 * t)


# palette from src/work/flight/worlds.ts (BIRD.ice) plus deeper flight-feather blues
BACK = lin('#5A96D4')
BODY = lin('#9FD6F2')
BELLY = lin('#F2FAFE')
CAP = lin('#3F78C8')
INK = lin('#1D3360')
FROST = lin('#EAF8FF')
BEAK0, BEAK1 = lin('#9C8F86'), lin('#4A4440')


# ================================================================ mesh builder
class Builder:
    """Collects every part into one mesh: positions, faces, colours, material, smoothing, skin weights."""

    def __init__(self):
        self.V, self.C, self.W = [], [], []
        self.F, self.M, self.S = [], [], []

    def add(self, verts, faces, cols, mats, smooth_, weight, mirror=False):
        for side in ((1, -1) if mirror else (1,)):
            base = len(self.V)
            for v, c in zip(verts, cols):
                p = (v[0] * side, v[1], v[2])
                self.V.append(p)
                self.C.append((*c, 1.0))
                self.W.append(weight(p))
            for f, m in zip(faces, mats):
                f = f if side == 1 else tuple(reversed(f))
                self.F.append(tuple(base + i for i in f))
                self.M.append(m)
                self.S.append(smooth_)


B = Builder()


def subdivided(verts, faces, levels):
    """Catmull-Clark the cage with Blender's own modifier; return verts, normals, faces."""
    me = bpy.data.meshes.new('cage')
    me.from_pydata(verts, [], faces)
    ob = bpy.data.objects.new('cage', me)
    bpy.context.collection.objects.link(ob)
    mod = ob.modifiers.new('sub', 'SUBSURF')
    mod.levels = mod.render_levels = levels
    dg = bpy.context.evaluated_depsgraph_get()
    ev = ob.evaluated_get(dg)
    m2 = ev.to_mesh()
    V = [tuple(v.co) for v in m2.vertices]
    N = [tuple(v.normal) for v in m2.vertices]
    F = [tuple(p.vertices) for p in m2.polygons]
    ev.to_mesh_clear()
    bpy.data.objects.remove(ob)
    bpy.data.meshes.remove(me)
    return V, N, F


def loft(sections, ring, axis='y'):
    """Sections: (s, cx/cy, cz, r_side, r_top, r_bottom). Builds rings along an axis and caps both ends."""
    verts, faces = [], []
    for (s, cu, cz, rs, rt, rb) in sections:
        for j in range(ring):
            a = 2 * math.pi * j / ring
            u = rs * math.cos(a)
            z = cz + (rt if math.sin(a) > 0 else rb) * math.sin(a)
            verts.append((u, s, z) if axis == 'y' else (s, cu + u, z))
    n = len(sections)
    for i in range(n - 1):
        for j in range(ring):
            a, b = i * ring + j, i * ring + (j + 1) % ring
            faces.append((a, b, b + ring, a + ring))
    for end, idx in ((0, 0), (n - 1, n - 1)):
        s, cu, cz = sections[idx][:3]
        verts.append((0, s, cz) if axis == 'y' else (s, cu, cz))
        c = len(verts) - 1
        for j in range(ring):
            a, b = idx * ring + j, idx * ring + (j + 1) % ring
            faces.append((a, b, c) if end else (b, a, c))
    return verts, faces


def jitter(p, amt=0.035):
    h = math.sin(p[0] * 41.3 + p[1] * 17.1 + p[2] * 29.7) * 43758.5453
    return 1 + amt * ((h - math.floor(h)) - 0.5) * 2


ROOT_W = lambda p: {'root': 1.0}  # noqa: E731

# ================================================================ body + head (one loft)
#            y      _   z     side  top   bottom
BODY_SECTIONS = [
    (-2.55, 0, 0.56, 0.10, 0.10, 0.10),
    (-2.42, 0, 0.60, 0.27, 0.27, 0.25),
    (-2.18, 0, 0.66, 0.40, 0.38, 0.34),
    (-1.92, 0, 0.64, 0.42, 0.40, 0.36),
    (-1.62, 0, 0.52, 0.36, 0.34, 0.40),  # neck
    (-1.25, 0, 0.38, 0.47, 0.42, 0.52),
    (-0.75, 0, 0.22, 0.66, 0.52, 0.66),  # chest
    (-0.10, 0, 0.12, 0.72, 0.55, 0.64),
    (0.55, 0, 0.10, 0.64, 0.48, 0.52),
    (1.15, 0, 0.12, 0.46, 0.34, 0.34),
    (1.65, 0, 0.14, 0.27, 0.18, 0.18),
    (1.95, 0, 0.15, 0.10, 0.07, 0.07),
]
EYE = (0.355, -2.16, 0.74)

v, f = loft(BODY_SECTIONS, 16)
V, N, F = subdivided(v, f, 2)
cols = []
for p, n in zip(V, N):
    x, y, z = p
    c = mix(BODY, BACK, smooth(ramp(n[2], 0.05, 0.75)))
    c = mix(c, BELLY, smooth(ramp(-n[2], -0.15, 0.45)))
    if y < -1.75:  # crown cap
        c = mix(c, CAP, smooth(ramp(n[2], 0.35, 0.8)))
    if y < -1.2 and n[2] < 0.2:  # pale throat
        c = mix(c, BELLY, smooth(ramp(-n[2], -0.2, 0.3)) * 0.85)
    # ink stripe through the eye, trailing back
    dy, dz = (y - (EYE[1] + 0.12)) / 0.38, (z - EYE[2]) / 0.11
    d = math.sqrt(dy * dy + dz * dz)
    if abs(x) > 0.12:
        c = mix(c, INK, (1 - ramp(d, 0.55, 1.0)) * 0.9)
    cols.append(scale(c, jitter(p)))
B.add(V, F, cols, [0] * len(F), True, ROOT_W)

# ---------------------------------------------------------------- beak (hooked)
beak_sections = []
for i in range(7):
    t = i / 6
    y = -2.48 - t * 0.72
    zc = 0.55 - 0.16 * t * t
    r = 0.16 * (1 - t) ** 0.9 + 0.012
    beak_sections.append((y, 0, zc, r * 0.95, r * 0.85, r * 0.75))
v, f = loft(beak_sections, 8)
V, N, F = subdivided(v, f, 1)
cols = [scale(mix(BEAK0, BEAK1, ramp(-p[1], 2.5, 3.15)), 1.0) for p in V]
B.add(V, F, cols, [0] * len(F), True, ROOT_W)


# ---------------------------------------------------------------- eyes
def ball(c, r, sub=2):
    """Small UV sphere (rings x segments)."""
    rings, segs = 6 * sub, 8 * sub
    verts, faces = [], []
    for i in range(rings + 1):
        th = math.pi * i / rings
        for j in range(segs):
            ph = 2 * math.pi * j / segs
            verts.append((c[0] + r * math.sin(th) * math.cos(ph), c[1] + r * math.sin(th) * math.sin(ph), c[2] + r * math.cos(th)))
    for i in range(rings):
        for j in range(segs):
            a, b = i * segs + j, i * segs + (j + 1) % segs
            faces.append((a, b, b + segs, a + segs))
    return verts, faces


v, f = ball(EYE, 0.062)
B.add(v, f, [INK] * len(v), [2] * len(f), True, ROOT_W, mirror=True)


# ================================================================ feathers
def feather(root, yaw, length, width, c0, c1, droop=0.05, pitch=0.0, asym=0.7, frost_from=None, seg=6, camber=0.08):
    """A cambered, drooping feather card pointing along local +X before yaw/pitch."""
    rows = []
    for i in range(seg + 1):
        t = i / seg
        if t < 0.72:
            w = width * (0.55 + 0.45 * t / 0.72)
        else:
            w = width * math.sqrt(max(0.0, 1 - ((t - 0.72) / 0.28) ** 2))
        w = max(w, width * 0.03)
        x = t * length
        zdroop = -droop * length * t * t
        rows.append(((x, -w * asym, zdroop), (x, 0.0, zdroop + width * camber), (x, w, zdroop)))
    mtx = Matrix.Translation(root) @ Matrix.Rotation(yaw, 4, 'Z') @ Matrix.Rotation(pitch, 4, 'Y')
    verts, cols, faces, mats = [], [], [], []
    k = 1 + random.uniform(-0.05, 0.05)
    for i, row in enumerate(rows):
        t = i / seg
        base = mix(c0, c1, t ** 1.4)
        for j, p in enumerate(row):
            verts.append(tuple(mtx @ Vector(p)))
            cols.append(scale(base, k * (1.14 if j == 1 else 0.9)))
    for i in range(seg):
        a, b = i * 3, (i + 1) * 3
        m = 1 if frost_from is not None and (i + 0.5) / seg > frost_from else 0
        faces += [(a, a + 1, b + 1, b), (a + 1, a + 2, b + 2, b + 1)]
        mats += [m, m]
    return verts, faces, cols, mats


SH, EL, WR = 0.62, 2.5, 4.0  # shoulder, elbow, wrist (distance from the centre line)
ZW = 0.40  # wing height on the body


def y_le(x):
    """Leading edge of the wing, seen from above."""
    pts = [(SH, -0.55), (EL, -0.72), (WR, -0.46), (WR + 0.7, -0.18)]
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        if x <= x1:
            return y0 + (y1 - y0) * ramp(x, x0, x1)
    return pts[-1][1]


def wing_w(p):
    ax = abs(p[0])
    side = 'R' if p[0] > 0 else 'L'
    attach = smooth(ramp(ax, SH - 0.05, SH + 0.45))
    lo = smooth(ramp(ax, EL - 0.4, EL + 0.4))
    return {'root': 1 - attach, f'wing_up.{side}': attach * (1 - lo), f'wing_lo.{side}': attach * lo}


def add_feather(*args, **kw):
    v, f, c, m = feather(*args, **kw)
    B.add(v, f, c, m, True, wing_w, mirror=True)


# primaries: fan from the hand, longest towards the tip, frost tips
for i in range(10):
    k = i / 9
    x = EL + 0.15 + k * (WR - EL + 0.1)
    add_feather((x, y_le(x) + 0.22, ZW - 0.03 - i * 0.004), math.radians(96 - 76 * k),
                2.15 + 1.3 * k ** 0.8, 0.5, lin('#4C8BD0'), FROST,
                droop=0.035, pitch=math.radians(3), asym=0.45, frost_from=0.6)
# secondaries: along the forearm, pointing back, slightly outward
for i in range(13):
    k = i / 12
    x = SH + 0.25 + k * (EL - SH - 0.05)
    add_feather((x, y_le(x) + 0.3, ZW - 0.02 + i * 0.003), math.radians(92 - 10 * k),
                1.95 - 0.15 * k, 0.56, lin('#5C9AD6'), lin('#D6EEFA'),
                droop=0.05, pitch=math.radians(4), asym=0.85, frost_from=0.78)
# greater coverts
for i in range(18):
    k = i / 17
    x = SH + 0.15 + k * (WR - SH + 0.1)
    add_feather((x, y_le(x) + 0.16, ZW + 0.05), math.radians(90 - 45 * k),
                1.15 - 0.3 * k, 0.42, lin('#78B4E4'), lin('#BEE2F6'), droop=0.08, pitch=math.radians(5), asym=0.9)
# median coverts
for i in range(20):
    k = i / 19
    x = SH + 0.08 + k * (WR - SH + 0.25)
    add_feather((x, y_le(x) + 0.08, ZW + 0.1), math.radians(88 - 50 * k),
                0.72 - 0.2 * k, 0.34, lin('#8CC6EC'), lin('#A8DCF4'), droop=0.1, pitch=math.radians(6), asym=0.9, seg=4)
# lesser coverts, close to the leading edge
for i in range(22):
    k = i / 21
    x = SH + 0.02 + k * (WR - SH + 0.45)
    add_feather((x, y_le(x) + 0.02, ZW + 0.14), math.radians(86 - 55 * k),
                0.42 - 0.1 * k, 0.26, lin('#A8DCF4'), lin('#9FD6F2'), droop=0.12, pitch=math.radians(8), asym=0.9, seg=3)

# leading edge (patagium): a smooth lofted ridge from shoulder to wrist
edge_sections = []
for i in range(9):
    t = i / 8
    x = SH - 0.15 + t * (WR + 0.55 - SH + 0.15)
    chord = 0.62 * (1 - 0.55 * ramp(x, EL, WR + 0.55))
    thick = 0.07 * (1 - 0.5 * t) + 0.015
    edge_sections.append((x, y_le(x) + chord * 0.4, ZW + 0.07, chord * 0.5, thick, thick * 0.5))
v, f = loft(edge_sections, 10, axis='x')
V, N, F = subdivided(v, f, 1)
cols = [scale(mix(lin('#A8DCF4'), BELLY, smooth(ramp(-(p[1] - y_le(p[0])), -0.1, 0.05))), jitter(p)) for p in V]
B.add(V, F, cols, [0] * len(F), True, wing_w, mirror=True)


# ---------------------------------------------------------------- tail fan
def tail_w(p):
    t = smooth(ramp(p[1], 1.55, 2.2))
    return {'root': 1 - t, 'tail': t}


for i in range(9):
    k = (i - 4) / 4  # -1 .. 1
    v, f, c, m = feather((k * 0.16, 1.55, 0.16 - abs(k) * 0.02 + i * 0.002), math.radians(90) - k * 0.42,
                         2.55 - abs(k) * 0.5, 0.5, lin('#4F8BD0'), lin('#E3F5FF'),
                         droop=-0.01, pitch=math.radians(-4), asym=1.0, frost_from=0.75)
    B.add(v, f, c, m, True, tail_w)
for i in range(7):  # upper tail coverts
    k = (i - 3) / 3
    v, f, c, m = feather((k * 0.14, 1.2, 0.3), math.radians(90) - k * 0.35, 1.05, 0.36,
                         lin('#6FA9E0'), lin('#A8DCF4'), droop=0.04, asym=1.0, seg=4)
    B.add(v, f, c, m, True, tail_w)

# ---------------------------------------------------------------- crest: three swept plumes
for i, (yaw, length, rise) in enumerate([(0.0, 1.35, 0.30), (0.2, 1.0, 0.22), (-0.2, 1.0, 0.22)]):
    v, f, c, m = feather((0, -2.0, 0.98), math.radians(90) + yaw, length, 0.17,
                         CAP, lin('#CFEAF8'), droop=-rise, pitch=math.radians(-20), asym=1.0, frost_from=0.7, seg=5)
    B.add(v, f, c, m, True, ROOT_W)


# ================================================================ materials
def material(name, rough, emit=None, strength=0.0, vcol=True, base='#FFFFFF'):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.use_backface_culling = False  # feathers are single cards: double-sided in glTF
    nt = m.node_tree
    p = nt.nodes.get('Principled BSDF')
    p.inputs['Roughness'].default_value = rough
    p.inputs['Base Color'].default_value = (*lin(base), 1)
    if vcol:
        vc = nt.nodes.new('ShaderNodeVertexColor')
        vc.layer_name = 'Col'
        nt.links.new(vc.outputs['Color'], p.inputs['Base Color'])
    if emit:
        p.inputs['Emission Color'].default_value = (*lin(emit), 1)
        p.inputs['Emission Strength'].default_value = strength
    return m


MATS = [
    material('Plumage', 0.62),
    material('Frost', 0.5, emit='#DFF4FF', strength=0.35),
    material('Eye', 0.08, emit='#9FE3FF', strength=0.25, vcol=False, base='#0E1830'),
]

# ================================================================ one mesh
me = bpy.data.meshes.new('Hyo')
me.from_pydata(B.V, [], B.F)
me.update()
for m in MATS:
    me.materials.append(m)
for poly, mi, sm in zip(me.polygons, B.M, B.S):
    poly.material_index = mi
    poly.use_smooth = sm
col = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
for i, c in enumerate(B.C):
    col.data[i].color = c
bird = bpy.data.objects.new('Hyo', me)
bpy.context.collection.objects.link(bird)

# ================================================================ armature
arm = bpy.data.armatures.new('Rig')
rig = bpy.data.objects.new('Rig', arm)
bpy.context.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode='EDIT')
eb = arm.edit_bones
root = eb.new('root')
root.head, root.tail = (0, 1.0, 0.2), (0, -1.0, 0.2)
tail = eb.new('tail')
tail.head, tail.tail, tail.parent = (0, 1.55, 0.16), (0, 3.8, 0.16), root
for s, side in ((1, 'R'), (-1, 'L')):
    up = eb.new(f'wing_up.{side}')
    up.head, up.tail, up.parent = (s * SH, -0.45, ZW + 0.05), (s * EL, -0.55, ZW + 0.05), root
    lo = eb.new(f'wing_lo.{side}')
    lo.head, lo.tail, lo.parent, lo.use_connect = (s * EL, -0.55, ZW + 0.05), (s * (WR + 1.6), -0.3, ZW + 0.05), up, True
bpy.ops.object.mode_set(mode='OBJECT')

groups = {}
for i, w in enumerate(B.W):
    for name, val in w.items():
        if val < 1e-4:
            continue
        g = groups.get(name) or bird.vertex_groups.new(name=name)
        groups[name] = g
        g.add([i], val, 'REPLACE')
bird.parent = rig
bird.modifiers.new('Armature', 'ARMATURE').object = rig

# ================================================================ fly: 1 s loop
rig.animation_data_create()
rig.animation_data.action = bpy.data.actions.new('fly')
pb = rig.pose.bones
FWD, SIDE, UPAX = Vector((0, 1, 0)), Vector((1, 0, 0)), Vector((0, 0, 1))


def about(bone, axis, angle):
    rest = rig.data.bones[bone].matrix_local.to_3x3()
    return Quaternion((rest.inverted() @ axis).normalized(), angle)


for fr in range(1, 26):
    t = (fr - 1) / 24 * 2 * math.pi
    # a faster, stronger downstroke: skew the phase
    ph = t + 0.35 * math.sin(t)
    up_a = 0.42 * math.sin(ph) + 0.06
    lo_a = 0.30 * math.sin(ph - 0.75)
    fold = 0.22 * max(0.0, math.cos(ph - 0.3))  # hand sweeps back on the upstroke
    for s, side in ((1, 'R'), (-1, 'L')):
        u, l = f'wing_up.{side}', f'wing_lo.{side}'
        pb[u].rotation_quaternion = about(u, FWD, -s * up_a)
        pb[l].rotation_quaternion = about(l, FWD, -s * lo_a) @ about(l, UPAX, s * fold)
        pb[u].keyframe_insert('rotation_quaternion', frame=fr)
        pb[l].keyframe_insert('rotation_quaternion', frame=fr)
    pb['tail'].rotation_quaternion = about('tail', SIDE, 0.08 * math.sin(t + 1.4))
    pb['tail'].keyframe_insert('rotation_quaternion', frame=fr)
    pb['root'].rotation_quaternion = about('root', SIDE, 0.035 * math.sin(t - 0.5))
    pb['root'].keyframe_insert('rotation_quaternion', frame=fr)

# ================================================================ export
bpy.ops.object.select_all(action='DESELECT')
rig.select_set(True)
bird.select_set(True)
opts = dict(filepath=os.path.join(OUT, 'ice.glb'), export_format='GLB', use_selection=True,
            export_animations=True, export_yup=True, export_apply=False)
try:
    bpy.ops.export_scene.gltf(**opts, export_vertex_color='MATERIAL')
except TypeError:
    bpy.ops.export_scene.gltf(**opts)

# ================================================================ preview in the ice world's light (not exported)
world = bpy.data.worlds.new('Sky')
scene.world = world
world.use_nodes = True
nt = world.node_tree
bg = nt.nodes['Background']
grad = nt.nodes.new('ShaderNodeValToRGB')
grad.color_ramp.elements[0].color = (*lin('#CFE5F8'), 1)  # horizon
grad.color_ramp.elements[1].color = (*lin('#2A64C8'), 1)  # zenith
sep = nt.nodes.new('ShaderNodeSeparateXYZ')
tc = nt.nodes.new('ShaderNodeTexCoord')
nt.links.new(tc.outputs['Generated'], sep.inputs[0])
nt.links.new(sep.outputs['Z'], grad.inputs[0])
nt.links.new(grad.outputs['Color'], bg.inputs['Color'])
bg.inputs['Strength'].default_value = 1.0

sun = bpy.data.objects.new('Sun', bpy.data.lights.new('Sun', 'SUN'))
sun.data.energy, sun.data.color, sun.data.angle = 4.0, lin('#FFF6E8'), math.radians(2)
sun.rotation_euler = (math.radians(48), math.radians(10), math.radians(-40))
bpy.context.collection.objects.link(sun)
rim = bpy.data.objects.new('Rim', bpy.data.lights.new('Rim', 'AREA'))
rim.data.energy, rim.data.size, rim.data.color = 3000, 10, lin('#E8F6FF')
rim.location = (0, 12, 7)
rim.rotation_euler = (math.radians(-55), 0, math.radians(180))
bpy.context.collection.objects.link(rim)

cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam'))
cam.data.lens = 50
bpy.context.collection.objects.link(cam)
scene.camera = cam


def aim(loc, target):
    cam.location = loc
    cam.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()


for engine in ('BLENDER_EEVEE', 'BLENDER_EEVEE_NEXT'):
    try:
        scene.render.engine = engine
        break
    except TypeError:
        continue
scene.render.resolution_x, scene.render.resolution_y = 1280, 800
scene.view_settings.view_transform = 'AgX'

shots = [
    ('hero', 4, (14.0, -19.0, 9.0), (0, 0.6, 0.2)),
    ('down', 16, (14.0, -19.0, 9.0), (0, 0.6, 0.2)),
    ('top', 4, (0.0, 3.0, 26.0), (0, 0.8, 0)),
    ('head', 4, (3.2, -6.4, 1.8), (0, -2.2, 0.6)),
]
for tag, frame, loc, target in shots:
    scene.frame_set(frame)
    aim(loc, target)
    scene.render.filepath = os.path.join(OUT, f'ice-preview-{tag}.png')
    bpy.ops.render.render(write_still=True)

scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'ice.blend'))
print('HYO_DONE', len(me.vertices), 'verts', sum(len(p.vertices) - 2 for p in me.polygons), 'tris')
