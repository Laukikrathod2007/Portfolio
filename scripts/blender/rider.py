"""The rider: Laukik on the bird's back, built by script in Blender from references.

Run (no UI needed):
  "C:\\Program Files\\Blender Foundation\\Blender 5.2\\blender.exe" -b --factory-startup -P scripts/blender/rider.py

Writes to models-raw/: rider.blend, rider.glb (then `node scripts/models.mjs rider.glb`),
rider-preview-*.png.

References (everything below is measured or copied, not guessed):
  Outfit and colours: the drawn rider in src/work/flight/engine.ts (buildRider + WALKER):
    dark jacket with a pale zip, dark trousers, dark sneakers with white soles,
    backpack with a reflective stripe and straps, headphones with pale pads,
    black hair blown back, red scarf streaming behind.
  Body proportions: Drillis, Contini & Bluestein (1966), "Body segment parameters",
    as tabulated by T. Armstrong, U. Michigan Center for Ergonomics
    (public.websites.umich.edu/tja/reach/reach.html), as fractions of stature H:
    shoulder-elbow 0.188, elbow-wrist 0.145, hand 0.108, centre-shoulder 0.129,
    floor-shoulder 0.818, floor-hip 0.530. Leg and head values from the same
    Drillis-Contini figure: thigh 0.245, shank 0.246, foot 0.152, head 0.130.
  Posture: the modern racing crouch ("martini glass"): trunk folded forward,
    knees deeply bent, hands forward low on the neck, head up and steady while
    the body absorbs the mount's bounce (Pfau et al., Science 2009, summarised
    by Scientific American, 16 July 2009). The ride loop does exactly that.
  The face is a generic adult face: no photo of Laukik is used. Give one to refine it.

Conventions: faces -Y in Blender (glTF +Z), metres, one action "ride".
"""
import math
import os
import random

import bmesh
import bpy
from mathutils import Quaternion, Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'models-raw')
os.makedirs(OUT, exist_ok=True)
random.seed(11)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = 24
scene.frame_start, scene.frame_end = 1, 25


# ================================================================ helpers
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


def mul(c, k):
    return [min(1.0, x * k) for x in c]


def ramp(x, a, b):
    return max(0.0, min(1.0, (x - a) / (b - a)))


def smooth(t):
    return t * t * (3 - 2 * t)


def V(*a):
    return Vector(a)


def nrm(*a):
    return Vector(a).normalized()


def noise(p, f=37.0):
    h = math.sin(p[0] * f * 1.13 + p[1] * f * 0.71 + p[2] * f * 1.37) * 43758.5453
    return (h - math.floor(h)) - 0.5


# palette: WALKER in src/work/flight/engine.ts
PANTS = lin('#1A1C26')
SHOE = lin('#14151C')
SOLE = lin('#F1F3F8')
PACK = lin('#22252F')
ACCENT = lin('#98A6BE')
JACKET = lin('#1E2130')
SKIN = lin('#D69A72')
HAIR = lin('#131318')
PHONES = lin('#191B24')
PAD = lin('#8FA2C2')
SCARF = lin('#C8372D')
SCARF_D = lin('#8E2620')

# material slots
FABRIC, SKINM, HAIRM, PLASTIC, RUBBER, EYEM, REFLECT = range(7)


class Builder:
    def __init__(self):
        self.V, self.C, self.W, self.F, self.M = [], [], [], [], []

    def add(self, verts, faces, color, mat, weight, normals=None):
        base = len(self.V)
        for i, p in enumerate(verts):
            n = normals[i] if normals else (0, 0, 1)
            self.V.append(tuple(p))
            self.C.append((*color(Vector(p), Vector(n)), 1.0))
            self.W.append(weight(Vector(p)))
        for f in faces:
            self.F.append(tuple(base + i for i in f))
            self.M.append(mat if isinstance(mat, int) else mat(Vector(verts[f[0]])))


B = Builder()


def subdivided(verts, faces, levels):
    me = bpy.data.meshes.new('cage')
    me.from_pydata([tuple(v) for v in verts], [], faces)
    ob = bpy.data.objects.new('cage', me)
    bpy.context.collection.objects.link(ob)
    if levels:
        mod = ob.modifiers.new('sub', 'SUBSURF')
        mod.levels = mod.render_levels = levels
    dg = bpy.context.evaluated_depsgraph_get()
    ev = ob.evaluated_get(dg)
    m2 = ev.to_mesh()
    Vs = [tuple(v.co) for v in m2.vertices]
    Ns = [tuple(v.normal) for v in m2.vertices]
    Fs = [tuple(p.vertices) for p in m2.polygons]
    ev.to_mesh_clear()
    bpy.data.objects.remove(ob)
    bpy.data.meshes.remove(me)
    return Vs, Ns, Fs


def catmull(pts, per=6):
    """Smooth path through control points."""
    P = [Vector(p) for p in pts]
    if len(P) < 3:
        return [P[0].lerp(P[-1], i / (per * (len(P) - 1))) for i in range(per * (len(P) - 1) + 1)]
    out = []
    ext = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]
    for i in range(1, len(ext) - 2):
        p0, p1, p2, p3 = ext[i - 1], ext[i], ext[i + 1], ext[i + 2]
        for k in range(per):
            t = k / per
            t2, t3 = t * t, t * t * t
            out.append(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3))
    out.append(P[-1])
    return out


def interp(profile, t):
    """profile: [(t, rx, ry, du), ...] piecewise linear."""
    profile = [p if len(p) == 4 else (*p, 0.0) for p in profile]
    if t <= profile[0][0]:
        return profile[0][1:]
    for a, b in zip(profile, profile[1:]):
        if t <= b[0]:
            k = smooth((t - a[0]) / (b[0] - a[0]))
            return tuple(a[i] + (b[i] - a[i]) * k for i in range(1, 4))
    return profile[-1][1:]


def tube(pts, profile, side, ring=14, per=6, sq=1.0, caps=True, closed=False):
    """Loft elliptical (or squarish) sections along a smooth path.
    side: the vector the section's rx axis should lie along (parallel-transported).
    Returns verts, faces, plus a per-vertex t (0..1 along the path) and angle."""
    prof = [p if len(p) == 4 else (*p, 0.0) for p in profile]
    path = catmull(pts, per) if not closed else [Vector(p) for p in pts]
    n = len(path)
    L = [0.0]
    for a, b in zip(path, path[1:]):
        L.append(L[-1] + (b - a).length)
    total = L[-1] or 1.0
    verts, faces, meta = [], [], []
    S = Vector(side)
    for i, c in enumerate(path):
        if closed:
            T = (path[(i + 1) % n] - path[i - 1]).normalized()
        else:
            T = (path[min(i + 1, n - 1)] - path[max(i - 1, 0)]).normalized()
        S = (S - S.dot(T) * T).normalized()
        U = T.cross(S)
        t = L[i] / total
        rx, ry, du = interp(prof, t)
        for j in range(ring):
            a = 2 * math.pi * j / ring
            ca, sa = math.cos(a), math.sin(a)
            if sq != 1.0:
                ca = math.copysign(abs(ca) ** sq, ca)
                sa = math.copysign(abs(sa) ** sq, sa)
            verts.append(c + S * (rx * ca) + U * (ry * sa + du))
            meta.append((t, a))
    rows = n
    for i in range(rows - (0 if closed else 1)):
        i2 = (i + 1) % rows
        for j in range(ring):
            a, b = i * ring + j, i * ring + (j + 1) % ring
            faces.append((a, b, i2 * ring + (j + 1) % ring, i2 * ring + j))
    if caps and not closed:
        for idx, end in ((0, False), (rows - 1, True)):
            c = path[idx]
            T = (path[min(idx + 1, n - 1)] - path[max(idx - 1, 0)]).normalized()
            _, _, du = interp(prof, 0.0 if idx == 0 else 1.0)
            Sx = (Vector(side) - Vector(side).dot(T) * T).normalized()
            verts.append(c + T.cross(Sx) * du)
            meta.append((0.0 if idx == 0 else 1.0, 0.0))
            ci = len(verts) - 1
            for j in range(ring):
                a, b = idx * ring + j, idx * ring + (j + 1) % ring
                faces.append((a, b, ci) if end else (b, a, ci))
    return verts, faces, meta


def add_tube(pts, profile, side, color, mat, weight, ring=14, per=6, sq=1.0, sub=1, caps=True, closed=False):
    v, f, _ = tube(pts, profile, side, ring, per, sq, caps, closed)
    Vs, Ns, Fs = subdivided(v, f, sub)
    B.add(Vs, Fs, color, mat, weight, Ns)


def flat(c, jit=0.04):
    return lambda p, n: mul(c, 1 + jit * noise(p) * 2)


# ================================================================ skeleton (reference proportions)
H = 1.75  # a generic adult stature; the engine rescales the model anyway
UPPER_ARM, FOREARM, HAND = 0.188 * H, 0.145 * H, 0.108 * H
THIGH, SHANK, FOOT = 0.245 * H, 0.246 * H, 0.152 * H
TRUNK = (0.818 - 0.530) * H  # hip joint height to shoulder height
HEAD_H = 0.130 * H
SHOULDER_HALF = 0.129 * H * 0.85  # joint centre sits inside the acromion
HIP_HALF = 0.055 * H

TRUNK_FLEX = math.radians(58)  # racing crouch: trunk folded well forward
T_DIR = V(0, -math.sin(TRUNK_FLEX), math.cos(TRUNK_FLEX))
BACK_N = V(0, math.cos(TRUNK_FLEX), math.sin(TRUNK_FLEX))  # out of the back
FRONT_N = -BACK_N

HIP_C = V(0, 0, 0)
SH_C = HIP_C + T_DIR * TRUNK
CHEST = HIP_C + T_DIR * (TRUNK * 0.68)
WAIST = HIP_C + T_DIR * (TRUNK * 0.32)
NECK_DIR = nrm(0, -0.62, 0.78)  # neck extends so the eyes look ahead
NECK_TOP = SH_C + NECK_DIR * 0.09
HEAD_C = NECK_TOP + V(0, -0.025, 0.085)

J = {}
for s, side in ((1, 'R'), (-1, 'L')):
    sh = SH_C + V(s * SHOULDER_HALF, 0, -0.025)
    el = sh + nrm(s * 0.28, -0.55, -0.79) * UPPER_ARM
    wr = el + nrm(-s * 0.18, -0.74, -0.65) * FOREARM
    hip = HIP_C + V(s * HIP_HALF, 0.0, -0.02)
    kn = hip + nrm(s * 0.62, -0.45, -0.64) * THIGH
    an = kn + nrm(0.0, 0.8, -0.6) * SHANK
    J[side] = dict(sh=sh, el=el, wr=wr, hip=hip, kn=kn, an=an,
                   hand_dir=nrm(-s * 0.1, -0.55, -0.83), foot_dir=nrm(s * 0.05, 0.75, -0.66))

# bones: name -> (head, tail, parent)
BONES = {
    'hips': (HIP_C, WAIST, None),
    'spine': (WAIST, CHEST, 'hips'),
    'chest': (CHEST, SH_C, 'spine'),
    'neck': (SH_C, NECK_TOP, 'chest'),
    'head': (NECK_TOP, HEAD_C + V(0, -0.03, 0.12), 'neck'),
}
for side, j in J.items():
    BONES[f'upper_arm.{side}'] = (j['sh'], j['el'], 'chest')
    BONES[f'forearm.{side}'] = (j['el'], j['wr'], f'upper_arm.{side}')
    BONES[f'hand.{side}'] = (j['wr'], j['wr'] + j['hand_dir'] * HAND, f'forearm.{side}')
    BONES[f'thigh.{side}'] = (j['hip'], j['kn'], 'hips')
    BONES[f'shin.{side}'] = (j['kn'], j['an'], f'thigh.{side}')
    BONES[f'foot.{side}'] = (j['an'], j['an'] + j['foot_dir'] * FOOT * 0.75, f'shin.{side}')

# scarf tail: from the back of the neck, streaming back
SCARF_PTS = [SH_C + BACK_N * 0.07 + V(0, 0.02, 0.06)]
for k in range(1, 6):
    SCARF_PTS.append(SCARF_PTS[0] + V(0.02 * math.sin(k * 1.3), 0.13 * k, 0.03 * k - 0.004 * k * k))
for i in range(4):
    BONES[f'scarf.{i + 1}'] = (SCARF_PTS[i], SCARF_PTS[i + 1], 'neck' if i == 0 else f'scarf.{i}')


def seg_dist(p, a, b):
    ab = b - a
    t = max(0.0, min(1.0, (p - a).dot(ab) / ab.length_squared))
    return (p - (a + ab * t)).length


def weights(cands, sharp=5.0):
    def f(p):
        ds = sorted(((seg_dist(p, BONES[b][0], BONES[b][1]), b) for b in cands))[:2]
        ws = [(1 / (d + 0.004) ** sharp, b) for d, b in ds]
        tot = sum(w for w, _ in ws)
        return {b: w / tot for w, b in ws}
    return f


def only(b):
    return lambda p: {b: 1.0}


# ================================================================ trousers
seat_w = weights(['hips', 'spine', 'thigh.R', 'thigh.L'])
add_tube([HIP_C - T_DIR * 0.1, HIP_C + T_DIR * 0.02, WAIST + T_DIR * 0.04],
         [(0, 0.12, 0.09, 0.0), (0.35, 0.175, 0.12, 0.0), (0.75, 0.16, 0.105, 0.0), (1, 0.145, 0.1, 0.0)],
         (1, 0, 0), flat(PANTS), FABRIC, seat_w, ring=18)

for side, j in J.items():
    s = 1 if side == 'R' else -1
    leg_w = weights(['hips', f'thigh.{side}', f'shin.{side}'], 6)
    start = j['hip'] + V(-s * 0.03, 0, 0.03)
    knee_front = j['kn']
    pts = [start, start.lerp(j['kn'], 0.5), knee_front, knee_front.lerp(j['an'], 0.5), j['an'] + nrm(0, 0.8, -0.6) * 0.03]

    def pants_col(p, n, j=j):
        # fabric creases: darker in the knee bend, faint seam sheen
        c = mul(PANTS, 1 + 0.06 * noise(p, 60))
        k = (p - j['kn']).length
        return mul(c, 0.82 + 0.18 * ramp(k, 0.03, 0.12))
    add_tube(pts,
             [(0, 0.098, 0.098), (0.2, 0.088, 0.09), (0.45, 0.064, 0.066), (0.5, 0.063, 0.064),
              (0.62, 0.062, 0.066, 0.006), (0.85, 0.05, 0.052), (1, 0.047, 0.048)],
             (0, 0, 1), pants_col, FABRIC, leg_w, ring=14)

# ================================================================ jacket
jacket_w = weights(['hips', 'spine', 'chest'], 4)


def jacket_col(p, n):
    c = mul(JACKET, 1 + 0.05 * noise(p, 50))
    # soft sheen on the shoulders where light hits a nylon shell
    c = mix(c, mul(JACKET, 1.35), 0.4 * smooth(ramp(n.dot(BACK_N), 0.4, 0.95)))
    return c


torso_pts = [WAIST - T_DIR * 0.05, WAIST, HIP_C + T_DIR * (TRUNK * 0.5), CHEST, SH_C - T_DIR * 0.04, SH_C + T_DIR * 0.035]
add_tube(torso_pts,
         [(0, 0.162, 0.118, -0.004), (0.12, 0.158, 0.112, -0.004), (0.4, 0.152, 0.11, -0.006),
          (0.68, 0.175, 0.125, -0.012), (0.86, 0.2, 0.11, -0.005), (0.95, 0.15, 0.085), (1, 0.07, 0.06)],
         (1, 0, 0), jacket_col, FABRIC, jacket_w, ring=20)
# hem band
add_tube([WAIST - T_DIR * 0.075, WAIST - T_DIR * 0.035],
         [(0, 0.168, 0.124, -0.004), (1, 0.166, 0.122, -0.004)], (1, 0, 0),
         flat(mul(JACKET, 0.8)), FABRIC, jacket_w, ring=20, caps=False)
# collar: a stand-up collar around the neck base
add_tube([SH_C - NECK_DIR * 0.01, SH_C + NECK_DIR * 0.06],
         [(0, 0.082, 0.078), (1, 0.07, 0.066)], (1, 0, 0), flat(mul(JACKET, 0.92)), FABRIC, weights(['chest', 'neck']), ring=16, caps=False)


# zip down the front: follows the torso surface
def torso_front(t):
    # sample the same path + profile the torso used
    path = catmull(torso_pts, 6)
    L = [0.0]
    for a, b in zip(path, path[1:]):
        L.append(L[-1] + (b - a).length)
    target = t * L[-1]
    for i in range(len(path) - 1):
        if L[i + 1] >= target:
            k = (target - L[i]) / (L[i + 1] - L[i] or 1)
            c = path[i].lerp(path[i + 1], k)
            break
    rx, ry, du = interp([(0, 0.162, 0.118, -0.004), (0.12, 0.158, 0.112, -0.004), (0.4, 0.152, 0.11, -0.006),
                         (0.68, 0.175, 0.125, -0.012), (0.86, 0.2, 0.11, -0.005), (0.95, 0.15, 0.085), (1, 0.07, 0.06)], t)
    return c + BACK_N * du + FRONT_N * (ry + 0.002)


zip_pts = [torso_front(t) for t in (0.02, 0.25, 0.5, 0.72, 0.9)]
add_tube(zip_pts, [(0, 0.006, 0.004), (1, 0.006, 0.004)], (1, 0, 0), flat(ACCENT, 0.0), REFLECT, jacket_w, ring=6, sub=0)

# sleeves
for side, j in J.items():
    s = 1 if side == 'R' else -1
    arm_w = weights(['chest', f'upper_arm.{side}', f'forearm.{side}'], 6)
    start = j['sh'] + V(-s * 0.05, 0, 0.0)
    pts = [start, j['sh'], j['sh'].lerp(j['el'], 0.5), j['el'], j['el'].lerp(j['wr'], 0.5), j['wr'] - nrm(*(j['wr'] - j['el'])) * 0.015]

    def sleeve_col(p, n, j=j):
        c = jacket_col(p, n)
        return mul(c, 0.8 + 0.2 * ramp((p - j['el']).length, 0.02, 0.09))  # bunching at the elbow
    add_tube(pts,
             [(0, 0.075, 0.075), (0.15, 0.068, 0.07), (0.35, 0.056, 0.058), (0.55, 0.05, 0.052),
              (0.75, 0.047, 0.047), (1, 0.04, 0.04)],
             nrm(0, 0, 1), sleeve_col, FABRIC, arm_w, ring=14)
    d = (j['wr'] - j['el']).normalized()
    add_tube([j['wr'] - d * 0.035, j['wr'] + d * 0.004], [(0, 0.043, 0.043), (1, 0.042, 0.042)], nrm(0, 0, 1),
             flat(mul(JACKET, 0.75)), FABRIC, only(f'forearm.{side}'), ring=14, caps=False)


# ================================================================ hands (gripping the neck feathers)
def skin_col(p, n):
    return mul(SKIN, 1 + 0.05 * noise(p, 90))


for side, j in J.items():
    s = 1 if side == 'R' else -1
    hw = only(f'hand.{side}')
    D = j['hand_dir']
    across = (V(s, 0, 0) - V(s, 0, 0).dot(D) * D).normalized()
    up = D.cross(across) * s  # back of the hand
    if up.z < 0:
        up = -up
    wr = j['wr']
    add_tube([wr - D * 0.03, wr + D * 0.01], [(0, 0.03, 0.026), (1, 0.032, 0.022)], across, skin_col, SKINM, hw, ring=10)
    palm0, palm1 = wr + D * 0.008, wr + D * 0.085
    add_tube([palm0, palm0.lerp(palm1, 0.5), palm1],
             [(0, 0.036, 0.018), (0.6, 0.043, 0.017), (1, 0.041, 0.015)], across, skin_col, SKINM, hw, ring=12, sq=0.75)
    for k, (off, ln) in enumerate([(-0.028, 0.95), (-0.009, 1.05), (0.01, 1.0), (0.028, 0.82)]):
        base = palm1 + across * off - D * 0.006
        seg = 0.024 * ln
        p1 = base + D * seg
        p2 = p1 + (D * 0.35 - up * 0.94).normalized() * seg * 0.85
        p3 = p2 + (-D * 0.55 - up * 0.83).normalized() * seg * 0.7
        add_tube([base, p1, p2, p3], [(0, 0.0095, 0.0085), (0.7, 0.0085, 0.0075), (1, 0.007, 0.006)],
                 across, skin_col, SKINM, hw, ring=8, per=3)
    t0 = wr + D * 0.03 - across * 0.03 * 1 - up * 0.008
    t1 = t0 + (D * 0.6 - across * 0.45 - up * 0.66).normalized() * 0.035
    t2 = t1 + (D * 0.7 + across * 0.25 - up * 0.66).normalized() * 0.028
    add_tube([t0, t1, t2], [(0, 0.013, 0.011), (1, 0.009, 0.008)], across, skin_col, SKINM, hw, ring=8, per=3)

# ================================================================ shoes
for side, j in J.items():
    s = 1 if side == 'R' else -1
    fw = only(f'foot.{side}')
    F = j['foot_dir']
    lat = (V(s, 0, 0) - V(s, 0, 0).dot(F) * F).normalized()
    top = F.cross(lat) * s
    shin_dir = (j['an'] - j['kn']).normalized()
    if top.dot(-shin_dir) < 0:
        top = -top
    heel = j['an'] - F * 0.06 - top * 0.035
    toe = j['an'] + F * (FOOT * 0.8) - top * 0.045
    mid = heel.lerp(toe, 0.45) + top * 0.012
    add_tube([heel, mid, toe], [(0, 0.04, 0.05), (0.4, 0.045, 0.045), (0.8, 0.044, 0.03), (1, 0.035, 0.02)],
             lat, flat(SHOE, 0.05), FABRIC, fw, ring=14)
    sole_off = -top * 0.04
    add_tube([heel + sole_off * 0.95, mid + sole_off * 1.05, toe + sole_off * 0.6],
             [(0, 0.044, 0.014), (0.5, 0.05, 0.014), (0.85, 0.047, 0.012), (1, 0.038, 0.01)],
             lat, flat(SOLE, 0.02), RUBBER, fw, ring=14, sq=0.6)
    # collar round the ankle, under the trouser hem
    add_tube([j['an'] - shin_dir * 0.03, j['an'] + shin_dir * 0.02], [(0, 0.046, 0.046), (1, 0.044, 0.044)],
             lat, flat(mul(SHOE, 1.2)), FABRIC, fw, ring=12, caps=False)

# ================================================================ neck
add_tube([SH_C - NECK_DIR * 0.04, NECK_TOP, HEAD_C + V(0, 0.01, -0.04)],
         [(0, 0.058, 0.056), (0.6, 0.052, 0.054), (1, 0.05, 0.05)], (1, 0, 0), skin_col, SKINM,
         weights(['neck', 'head', 'chest']), ring=14)

# ================================================================ head: sculpted sphere
HEAD_PITCH = math.radians(-8)  # chin slightly down, eyes ahead
head_rot = Quaternion((1, 0, 0), HEAD_PITCH)
HX, HY, HZ = 0.078, 0.098, 0.115  # half width, half depth, half height (HEAD_H 0.228)


def g(p, c, r):
    d = (p - Vector(c)).length
    return math.exp(-(d / r) ** 2)


def head_shape(u):
    """u: unit sphere point, head-local (x right, -y face, z up). Returns displaced point (still unit-ish)."""
    x, y, z = u
    p = Vector((x, y, z))
    # jaw narrows, chin comes forward
    if z < 0:
        k = -z
        p.x *= 1 - 0.26 * k * k
        if y < 0:
            p.y *= 1 - 0.1 * k
    # flatter face plane, rounder back of the skull
    if y < 0:
        p.y *= 0.92 + 0.08 * abs(z)
    else:
        p.y *= 1.03 + 0.04 * max(0.0, z)
    # temples a little flat
    p.x *= 1 - 0.06 * g(u, (1, -0.2, 0.45), 0.5)
    r = 1.0
    r -= 0.075 * (g(u, (0.36, -0.9, 0.12), 0.2) + g(u, (-0.36, -0.9, 0.12), 0.2))  # eye sockets
    r += 0.04 * (g(u, (0.33, -0.92, 0.3), 0.22) + g(u, (-0.33, -0.92, 0.3), 0.22))  # brow ridge
    r += 0.05 * (g(u, (0.6, -0.72, -0.1), 0.25) + g(u, (-0.6, -0.72, -0.1), 0.25))  # cheekbones
    # nose: bridge, then tip
    r += 0.09 * g(Vector((u[0] * 1.6, u[1], u[2] * 0.55)), (0, -1, 0.0), 0.16)
    r += 0.17 * g(Vector((u[0] * 1.1, u[1], u[2])), (0, -1, -0.16), 0.13)
    r -= 0.03 * (g(u, (0.14, -0.98, -0.2), 0.07) + g(u, (-0.14, -0.98, -0.2), 0.07))  # nostril wings
    r += 0.03 * g(Vector((u[0] * 0.6, u[1], u[2] * 2.2)), (0, -1, -0.82), 0.25)  # lips
    r -= 0.02 * g(Vector((u[0] * 0.5, u[1], u[2] * 4)), (0, -1, -1.7), 0.25)  # mouth line
    r += 0.05 * g(u, (0, -0.85, -0.68), 0.22)  # chin
    return p * r


rings, segs = 40, 56
hv, hf, hu = [], [], []
for i in range(rings + 1):
    th = math.pi * i / rings
    for k in range(segs):
        ph = 2 * math.pi * k / segs
        u = Vector((math.sin(th) * math.cos(ph), math.sin(th) * math.sin(ph), math.cos(th)))
        q = head_shape(u)
        q = Vector((q.x * HX, q.y * HY, q.z * HZ))
        hv.append(HEAD_C + head_rot @ q)
        hu.append(u)
for i in range(rings):
    for k in range(segs):
        a, b = i * segs + k, i * segs + (k + 1) % segs
        hf.append((a, a + segs, b + segs, b))
head_w = only('head')
UMAP = {tuple(round(c, 6) for c in v): u for v, u in zip(hv, hu)}


def head_col(p, n):
    u = UMAP.get(tuple(round(c, 6) for c in p))
    c = mul(SKIN, 1 + 0.035 * noise(p, 140))
    if u is None:
        return c
    c = mix(c, lin('#C77B5E'), 0.5 * (g(u, (0.5, -0.8, -0.25), 0.3) + g(u, (-0.5, -0.8, -0.25), 0.3)) + 0.45 * g(u, (0, -1, -0.15), 0.18))
    c = mix(c, mul(SKIN, 0.55), 0.7 * (g(u, (0.36, -0.9, 0.13), 0.13) + g(u, (-0.36, -0.9, 0.13), 0.13)))  # lids + socket shade
    c = mix(c, lin('#A8624F'), 0.75 * g(Vector((u[0] * 0.6, u[1], u[2] * 2.2)), (0, -1, -0.82), 0.22))
    brow = lambda sx: g(Vector((u[0] * 0.8, u[1], u[2] * 2.6)), (sx * 0.3, -0.93, 0.3 * 2.6), 0.16)  # noqa: E731
    c = mix(c, mul(HAIR, 1.6), min(1.0, 0.95 * (brow(1) + brow(-1))))  # brows
    c = mix(c, mul(SKIN, 0.8), 0.35 * smooth(ramp(-u[2], 0.35, 0.95)) * smooth(ramp(-u[1], 0.0, 0.6)))  # stubble shadow
    return c


B.add(hv, hf, head_col, SKINM, head_w)


def head_pt(u, lift=0.0):
    q = head_shape(Vector(u).normalized())
    q = q * (1 + lift)
    return HEAD_C + head_rot @ Vector((q.x * HX, q.y * HY, q.z * HZ))


# eyes: whites with dark irises, set in the sockets
for s in (1, -1):
    ec = head_pt((s * 0.36, -0.93, 0.12), -0.085)  # set into the socket, lids cover the top
    v, f = [], []
    er, rr, ss = 0.0105, 8, 12
    for i in range(rr + 1):
        th = math.pi * i / rr
        for k in range(ss):
            ph = 2 * math.pi * k / ss
            v.append(ec + V(er * math.sin(th) * math.cos(ph), er * math.sin(th) * math.sin(ph), er * math.cos(th)))
    for i in range(rr):
        for k in range(ss):
            a, b = i * ss + k, i * ss + (k + 1) % ss
            f.append((a, a + ss, b + ss, b))
    fwd = head_rot @ V(0, -1, 0)
    B.add(v, f, lambda p, n, ec=ec, fwd=fwd: lin('#1E1612') if (p - ec).normalized().dot(fwd) > 0.5 else lin('#CFC6BC'),
          EYEM, head_w)

# ================================================================ hair
HAIRLINE = lambda u: (u[2] > 0.42 - 0.25 * max(0.0, u[1])) if u[1] < 0.25 else (u[2] > -0.45)  # noqa: E731
cap_v, cap_f, idx = [], [], {}
for fi, face in enumerate(hf):
    us = [hu[i] for i in face]
    if all(HAIRLINE(u) and abs(u[0]) < 0.97 - 0.2 * max(0, -u[2]) for u in us):
        nf = []
        for i in face:
            if i not in idx:
                u = hu[i]
                thick = 0.07 + 0.05 * max(0.0, u[2])
                idx[i] = len(cap_v)
                cap_v.append(head_pt(u, thick))
            nf.append(idx[i])
        cap_f.append(tuple(nf))
B.add(cap_v, cap_f, lambda p, n: mul(HAIR, 1 + 0.25 * noise(p, 200)), HAIRM, head_w)

# swept-back clumps: start on the scalp, stream back with the wind
for k in range(46):
    a = random.uniform(-1.0, 1.0)
    zb = random.uniform(0.35, 0.95)
    u = Vector((math.sin(a) * math.sqrt(1 - zb * zb) * 0.95, -math.cos(a) * math.sqrt(1 - zb * zb) * 0.6 - 0.1, zb)).normalized()
    if not HAIRLINE(u):
        continue
    root = head_pt(u, 0.1)
    back = head_rot @ V(0, 1, 0)
    outw = (root - HEAD_C).normalized()
    ln = random.uniform(0.07, 0.12) * (1.2 if u[1] < 0 else 0.9)
    p1 = root + (back * 0.7 + outw * 0.35).normalized() * ln * 0.45
    p2 = p1 + (back * 0.9 + outw * 0.15 + V(0, 0, 0.02)).normalized() * ln * 0.55
    w = random.uniform(0.011, 0.017)
    add_tube([root, p1, p2], [(0, w, w * 0.5), (0.6, w * 0.8, w * 0.4), (1, 0.0015, 0.001)], outw.cross(back),
             lambda p, n: mul(HAIR, 1 + 0.4 * noise(p, 250)), HAIRM, head_w, ring=6, per=3, sub=0)

# ================================================================ headphones
band_pts = []
for k in range(11):
    a = math.pi * k / 10
    band_pts.append(head_pt((math.cos(a), 0.08, math.sin(a)), 0.22))
add_tube(band_pts, [(0, 0.008, 0.013), (1, 0.008, 0.013)], head_rot @ V(0, 1, 0), flat(PHONES, 0.03), PLASTIC, head_w, ring=10)
for s in (1, -1):
    c = head_pt((s, 0.08, 0.02), 0.0)
    ax = (head_rot @ V(s, 0, 0))
    add_tube([c + ax * 0.0, c + ax * 0.028], [(0, 0.04, 0.04), (0.8, 0.039, 0.039), (1, 0.03, 0.03)], head_rot @ V(0, 0, 1),
             flat(PHONES, 0.03), PLASTIC, head_w, ring=18)
    add_tube([c - ax * 0.012, c + ax * 0.004], [(0, 0.032, 0.032), (1, 0.036, 0.036)], head_rot @ V(0, 0, 1),
             flat(PAD, 0.03), FABRIC, head_w, ring=18)

# ================================================================ backpack
pack_c0 = WAIST + T_DIR * 0.05 + BACK_N * 0.16
pack_c1 = CHEST + T_DIR * 0.08 + BACK_N * 0.16
add_tube([pack_c0, pack_c0.lerp(pack_c1, 0.5), pack_c1],
         [(0, 0.12, 0.06), (0.3, 0.135, 0.078), (0.8, 0.13, 0.072), (1, 0.11, 0.05)],
         (1, 0, 0), lambda p, n: mul(PACK, 1 + 0.06 * noise(p, 40)), FABRIC, weights(['spine', 'chest']), ring=16, sq=0.55)
# front pocket and the reflective stripe
pk0 = pack_c0.lerp(pack_c1, 0.08) + BACK_N * 0.07
pk1 = pack_c0.lerp(pack_c1, 0.5) + BACK_N * 0.07
add_tube([pk0, pk1], [(0, 0.09, 0.025), (1, 0.085, 0.02)], (1, 0, 0), flat(mul(PACK, 0.85)), FABRIC,
         weights(['spine', 'chest']), ring=12, sq=0.55)
sc = pack_c0.lerp(pack_c1, 0.72) + BACK_N * 0.072
add_tube([sc - V(0.1, 0, 0), sc + V(0.1, 0, 0)], [(0, 0.006, 0.012), (1, 0.006, 0.012)], T_DIR, flat(ACCENT, 0.0),
         REFLECT, only('chest'), ring=8, sub=0)
# straps over the shoulders, down the front of the chest
for side, j in J.items():
    s = 1 if side == 'R' else -1
    x = s * 0.09
    p0 = pack_c1 + V(x, 0, 0) - BACK_N * 0.03
    p1 = SH_C + V(x, 0, 0) + BACK_N * 0.07 + T_DIR * 0.02
    p2 = SH_C + V(x * 1.05, 0, 0) + FRONT_N * 0.11 - T_DIR * 0.05
    p3 = CHEST + V(s * 0.14, 0, 0) + FRONT_N * 0.13 - T_DIR * 0.05
    add_tube([p0, p1, p2, p3], [(0, 0.022, 0.006), (1, 0.02, 0.006)], (1, 0, 0), flat(mul(PACK, 0.8)), FABRIC,
             weights(['chest', 'spine']), ring=8, sq=0.5)

# ================================================================ scarf: wrap + tail
ring_pts = []
for k in range(16):
    a = 2 * math.pi * k / 16
    S1 = V(1, 0, 0)
    S2 = NECK_DIR.cross(S1)
    ring_pts.append(SH_C + NECK_DIR * 0.035 + S1 * (0.072 * math.cos(a)) + S2 * (0.068 * math.sin(a)))


def scarf_col(p, n):
    return mix(SCARF, SCARF_D, 0.35 + 0.35 * noise(p, 30))


add_tube(ring_pts, [(0, 0.022, 0.03), (1, 0.022, 0.03)], NECK_DIR, scarf_col, FABRIC, weights(['neck', 'chest']),
         ring=10, closed=True)
add_tube(SCARF_PTS, [(0, 0.05, 0.008), (0.85, 0.045, 0.007), (1, 0.03, 0.006)], (1, 0, 0), scarf_col, FABRIC,
         weights(['neck', 'scarf.1', 'scarf.2', 'scarf.3', 'scarf.4'], 4), ring=10, sq=0.6)


# ================================================================ materials
def material(name, rough, emit=None, strength=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    p = nt.nodes.get('Principled BSDF')
    p.inputs['Roughness'].default_value = rough
    vc = nt.nodes.new('ShaderNodeVertexColor')
    vc.layer_name = 'Col'
    nt.links.new(vc.outputs['Color'], p.inputs['Base Color'])
    if emit:
        p.inputs['Emission Color'].default_value = (*lin(emit), 1)
        p.inputs['Emission Strength'].default_value = strength
    return m


MATS = [material('Fabric', 0.85), material('Skin', 0.55), material('Hair', 0.5), material('Plastic', 0.4),
        material('Rubber', 0.75), material('Eye', 0.15), material('Reflective', 0.35, emit='#98A6BE', strength=0.3)]
# scarf/strap tubes are closed, but the scarf tail is thin: keep everything double-sided like the bird
for m in MATS:
    m.use_backface_culling = False

me = bpy.data.meshes.new('Rider')
me.from_pydata(B.V, [], B.F)
me.update()
bm = bmesh.new()
bm.from_mesh(me)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
bm.to_mesh(me)
bm.free()
for m in MATS:
    me.materials.append(m)
for poly, mi in zip(me.polygons, B.M):
    poly.material_index = mi
    poly.use_smooth = True
col = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
for i, c in enumerate(B.C):
    col.data[i].color = c
body = bpy.data.objects.new('Rider', me)
bpy.context.collection.objects.link(body)

# ================================================================ armature + skin
arm = bpy.data.armatures.new('RiderRig')
rig = bpy.data.objects.new('RiderRig', arm)
bpy.context.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode='EDIT')
for name, (h, t, parent) in BONES.items():
    b = arm.edit_bones.new(name)
    b.head, b.tail = h, t
for name, (h, t, parent) in BONES.items():
    if parent:
        arm.edit_bones[name].parent = arm.edit_bones[parent]
bpy.ops.object.mode_set(mode='OBJECT')
groups = {}
for i, w in enumerate(B.W):
    for name, val in w.items():
        if val < 1e-3:
            continue
        grp = groups.get(name) or body.vertex_groups.new(name=name)
        groups[name] = grp
        grp.add([i], val, 'REPLACE')
body.parent = rig
body.modifiers.new('Armature', 'ARMATURE').object = rig

# ================================================================ ride: 1 s loop, same period as the bird's wingbeat
rig.animation_data_create()
rig.animation_data.action = bpy.data.actions.new('ride')
pb = rig.pose.bones
AX, AZ = V(1, 0, 0), V(0, 0, 1)


def about(bone, axis, angle):
    rest = rig.data.bones[bone].matrix_local.to_3x3()
    return Quaternion((rest.inverted() @ axis).normalized(), angle)


def local(bone, vec):
    return rig.data.bones[bone].matrix_local.to_3x3().inverted() @ vec


for fr in range(1, 26):
    t = (fr - 1) / 24 * 2 * math.pi
    b = math.sin(t)
    # the body rises and sinks with the wingbeat; the legs absorb it
    pb['hips'].location = local('hips', V(0, 0, 0.012 * b))
    pb['hips'].keyframe_insert('location', frame=fr)
    for side in ('R', 'L'):
        pb[f'thigh.{side}'].rotation_quaternion = about(f'thigh.{side}', AX, 0.05 * b)
        pb[f'shin.{side}'].rotation_quaternion = about(f'shin.{side}', AX, -0.08 * b)
        pb[f'upper_arm.{side}'].rotation_quaternion = about(f'upper_arm.{side}', AX, 0.05 * math.sin(t + 0.4))
        pb[f'forearm.{side}'].rotation_quaternion = about(f'forearm.{side}', AX, -0.07 * math.sin(t + 0.4))
        for bn in (f'thigh.{side}', f'shin.{side}', f'upper_arm.{side}', f'forearm.{side}'):
            pb[bn].keyframe_insert('rotation_quaternion', frame=fr)
    pb['spine'].rotation_quaternion = about('spine', AX, 0.03 * math.sin(t + 0.5))
    pb['chest'].rotation_quaternion = about('chest', AX, 0.02 * math.sin(t + 0.7))
    # head counter-rotates so the eyes stay level (the jockey reference)
    pb['head'].rotation_quaternion = about('head', AX, -0.05 * math.sin(t + 0.6)) @ about('head', AZ, 0.04 * math.sin(t + 1.0))
    for bn in ('spine', 'chest', 'head'):
        pb[bn].keyframe_insert('rotation_quaternion', frame=fr)
    for i in range(4):
        ph = 2 * t - i * 0.9
        pb[f'scarf.{i + 1}'].rotation_quaternion = about(f'scarf.{i + 1}', AZ, 0.22 * math.sin(ph)) @ about(f'scarf.{i + 1}', AX, 0.14 * math.sin(ph + 1.1))
        pb[f'scarf.{i + 1}'].keyframe_insert('rotation_quaternion', frame=fr)

# ================================================================ export
bpy.ops.object.select_all(action='DESELECT')
rig.select_set(True)
body.select_set(True)
opts = dict(filepath=os.path.join(OUT, 'rider.glb'), export_format='GLB', use_selection=True,
            export_animations=True, export_yup=True, export_apply=False)
try:
    bpy.ops.export_scene.gltf(**opts, export_vertex_color='MATERIAL')
except TypeError:
    bpy.ops.export_scene.gltf(**opts)

# numbers for src/work/flight/models.ts
zs = [v[2] for v in B.V]
ys = [v[1] for v in B.V]
zmin, zmax = min(zs), max(zs)
cy = (min(ys) + max(ys)) / 2
print('RIDER_FIT height=%.3f hips_above_feet=%.3f hips_behind_centre=%.3f head_above_hips=%.3f' % (
    zmax - zmin, -zmin, -cy, zmax))

# ================================================================ preview (not exported)
world = bpy.data.worlds.new('Sky')
scene.world = world
world.use_nodes = True
nt = world.node_tree
bg = nt.nodes['Background']
grad = nt.nodes.new('ShaderNodeValToRGB')
grad.color_ramp.elements[0].color = (*lin('#CFE5F8'), 1)
grad.color_ramp.elements[1].color = (*lin('#2A64C8'), 1)
sep = nt.nodes.new('ShaderNodeSeparateXYZ')
tc = nt.nodes.new('ShaderNodeTexCoord')
nt.links.new(tc.outputs['Generated'], sep.inputs[0])
nt.links.new(sep.outputs['Z'], grad.inputs[0])
nt.links.new(grad.outputs['Color'], bg.inputs['Color'])

sun = bpy.data.objects.new('Sun', bpy.data.lights.new('Sun', 'SUN'))
sun.data.energy, sun.data.color, sun.data.angle = 4.0, lin('#FFF6E8'), math.radians(2)
sun.rotation_euler = (math.radians(48), math.radians(10), math.radians(-40))
bpy.context.collection.objects.link(sun)
rim = bpy.data.objects.new('Rim', bpy.data.lights.new('Rim', 'AREA'))
rim.data.energy, rim.data.size, rim.data.color = 300, 3, lin('#E8F6FF')
rim.location = (0, 2.5, 1.6)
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
scene.render.resolution_x, scene.render.resolution_y = 960, 960
scene.view_settings.view_transform = 'AgX'

mid = V(0, -0.2, -0.05)
shots = [
    ('front', (1.6, -2.6, 0.9), mid),
    ('side', (3.2, -0.2, 0.2), mid),
    ('back', (-1.4, 2.6, 1.6), mid),
    ('face', (0.35, -1.25, 0.62), HEAD_C),
]
for tag, loc, target in shots:
    scene.frame_set(1)
    aim(loc, target)
    cam.data.lens = 85 if tag == 'face' else 50
    scene.render.filepath = os.path.join(OUT, f'rider-preview-{tag}.png')
    bpy.ops.render.render(write_still=True)

bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'rider.blend'))
print('RIDER_DONE', len(me.vertices), 'verts', sum(len(p.vertices) - 2 for p in me.polygons), 'tris')
