#!/usr/bin/env python3
"""
Production-ready glTF 2.0 binary (.glb) generator for DON'T LOOK BEHIND.
Builds public/models/feni_hero_survivor.glb with:
  - 17-joint humanoid skeleton & valid inverseBindMatrices
  - Sculpted anatomy matching reference identity & default outfit:
      * Unbranded beige/taupe short-sleeve crew-neck T-shirt
      * Charcoal-grey cargo pants with raised thigh pockets & flaps
      * Explicit black sneakers/shoes with dark charcoal tread soles
      * Left-wrist black wristwatch with metallic bezel
      * Matte black backpack with padded shoulder straps (zero military armor)
      * Layered dark messy curly hair clusters + short jawline beard & mustache
      * Embedded hero portrait UV projection texture (hero_face_uv.png)
  - Embedded PBR PNG textures
  - All 11 named AnimationClips:
      Idle, Walk, Run, Sprint, Jump, Land, Crouch, Aim, Shoot, Reload, Death
Coordinate system: Y-up, -Z forward, feet flush at y = 0.0, total height ~1.78m.
Pure Python 3 stdlib (zero Blender or external pip dependencies required).
"""

import json
import math
import os
import random
import struct

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TEX_DIR = os.path.join(ROOT, "public", "assets", "characters")
OUT_GLB = os.path.join(ROOT, "public", "models", "feni_hero_survivor.glb")


def quat_from_euler_xyz(rx: float, ry: float, rz: float):
    """Quaternion [x, y, z, w] matching intrinsic XYZ Euler order."""
    cx, sx = math.cos(rx * 0.5), math.sin(rx * 0.5)
    cy, sy = math.cos(ry * 0.5), math.sin(ry * 0.5)
    cz, sz = math.cos(rz * 0.5), math.sin(rz * 0.5)
    return [
        sx * cy * cz + cx * sy * sz,
        cx * sy * cz - sx * cy * sz,
        cx * cy * sz + sx * sy * cz,
        cx * cy * cz - sx * sy * sz,
    ]


class MeshBuilder:
    def __init__(self):
        self.pos = []
        self.norm = []
        self.uv = []
        self.joints = []
        self.weights = []
        self.indices = []

    def add_vertex(self, p, n, uv, j0, w0=1.0, j1=0, w1=0.0):
        idx = len(self.pos)
        self.pos.append((float(p[0]), float(p[1]), float(p[2])))
        ln = math.sqrt(n[0] * n[0] + n[1] * n[1] + n[2] * n[2]) or 1.0
        self.norm.append((float(n[0] / ln), float(n[1] / ln), float(n[2] / ln)))
        self.uv.append((float(uv[0]), float(uv[1])))
        self.joints.append((int(j0), int(j1), 0, 0))
        s = w0 + w1 or 1.0
        self.weights.append((float(w0 / s), float(w1 / s), 0.0, 0.0))
        return idx

    def add_tri(self, a, b, c):
        self.indices.extend([a, b, c])

    def add_lathe(self, profile, segs, offset, scale=(1.0, 1.0, 1.0), j0=0):
        """profile = list of (radius, local_y) from bottom to top."""
        ox, oy, oz = offset
        sx, sy, sz = scale
        rows = len(profile)
        base = len(self.pos)
        for ri, (r, ly) in enumerate(profile):
            v = ri / max(1, rows - 1)
            # Estimate slope normal
            if ri == 0:
                dr = profile[1][0] - r
                dy = profile[1][1] - ly
            elif ri == rows - 1:
                dr = r - profile[ri - 1][0]
                dy = ly - profile[ri - 1][1]
            else:
                dr = profile[ri + 1][0] - profile[ri - 1][0]
                dy = profile[ri + 1][1] - profile[ri - 1][1]
            ny_base = -dr
            nr_base = dy if abs(dy) > 1e-6 else 1.0
            for si in range(segs + 1):
                u = si / segs
                ang = u * math.pi * 2.0
                ca, sa = math.cos(ang), math.sin(ang)
                px = ox + sa * r * sx
                py = oy + ly * sy
                pz = oz + ca * r * sz
                nx = sa * nr_base / max(0.01, sx)
                ny = ny_base / max(0.01, sy)
                nz = ca * nr_base / max(0.01, sz)
                self.add_vertex((px, py, pz), (nx, ny, nz), (u, 1.0 - v), j0)
        stride = segs + 1
        for ri in range(rows - 1):
            for si in range(segs):
                a = base + ri * stride + si
                b = a + 1
                c = a + stride
                d = c + 1
                self.add_tri(a, c, b)
                self.add_tri(b, c, d)

    def add_sphere(self, center, radius, scale=(1.0, 1.0, 1.0), stacks=8, slices=12, j0=0):
        ox, oy, oz = center
        sx, sy, sz = scale
        base = len(self.pos)
        for i in range(stacks + 1):
            v = i / stacks
            phi = v * math.pi
            sp, cp = math.sin(phi), math.cos(phi)
            for j in range(slices + 1):
                u = j / slices
                theta = u * math.pi * 2.0
                st, ct = math.sin(theta), math.cos(theta)
                dx = sp * st
                dy = cp
                dz = sp * ct
                self.add_vertex(
                    (ox + dx * radius * sx, oy + dy * radius * sy, oz + dz * radius * sz),
                    (dx / max(0.01, sx), dy / max(0.01, sy), dz / max(0.01, sz)),
                    (u, v),
                    j0,
                )
        stride = slices + 1
        for i in range(stacks):
            for j in range(slices):
                a = base + i * stride + j
                b = a + 1
                c = a + stride
                d = c + 1
                self.add_tri(a, c, b)
                self.add_tri(b, c, d)

    def add_box(self, center, size, j0=0):
        ox, oy, oz = center
        hx, hy, hz = size[0] * 0.5, size[1] * 0.5, size[2] * 0.5
        faces = [
            ((0, 0, -1), [(-hx, -hy, -hz), (hx, -hy, -hz), (hx, hy, -hz), (-hx, hy, -hz)]),
            ((0, 0, 1), [(hx, -hy, hz), (-hx, -hy, hz), (-hx, hy, hz), (hx, hy, hz)]),
            ((-1, 0, 0), [(-hx, -hy, hz), (-hx, -hy, -hz), (-hx, hy, -hz), (-hx, hy, hz)]),
            ((1, 0, 0), [(hx, -hy, -hz), (hx, -hy, hz), (hx, hy, hz), (hx, hy, -hz)]),
            ((0, 1, 0), [(-hx, hy, -hz), (hx, hy, -hz), (hx, hy, hz), (-hx, hy, hz)]),
            ((0, -1, 0), [(-hx, -hy, hz), (hx, -hy, hz), (hx, -hy, -hz), (-hx, -hy, -hz)]),
        ]
        uvs = [(0, 1), (1, 1), (1, 0), (0, 0)]
        for n, corners in faces:
            b = len(self.pos)
            for (cx, cy, cz), uv in zip(corners, uvs):
                self.add_vertex((ox + cx, oy + cy, oz + cz), n, uv, j0)
            self.add_tri(b, b + 1, b + 2)
            self.add_tri(b, b + 2, b + 3)

    def add_face_projection_patch(self, head_world_pos, j_head):
        """Curved front-facing patch (-Z) mapped directly to hero_face_uv.png."""
        hx, hy, hz = head_world_pos
        w, h = 0.142, 0.152
        cols, rows = 14, 14
        base = len(self.pos)
        for ri in range(rows + 1):
            v = ri / rows
            ny = 1.0 - 2.0 * v  # +1 top, -1 bottom
            for ci in range(cols + 1):
                u = ci / cols
                # Character faces -Z: viewer's left (u=0) is character's right (+X)
                nx = 1.0 - 2.0 * u
                px = hx + nx * (w * 0.5)
                py = hy + 0.108 + ny * (h * 0.5)
                curve = max(0.0, 1.0 - nx * nx * 0.58 - ny * ny * 0.4) * 0.036
                pz = hz - 0.070 - curve
                n = (nx * 0.45, ny * 0.18, -1.0)
                self.add_vertex((px, py, pz), n, (u, v), j_head)
        stride = cols + 1
        for ri in range(rows):
            for ci in range(cols):
                a = base + ri * stride + ci
                b = a + 1
                c = a + stride
                d = c + 1
                # Outward winding toward -Z
                self.add_tri(a, b, c)
                self.add_tri(b, d, c)


def build_glb():
    # 17-joint humanoid skeleton matching src/game/humanoidRig.ts rest pose (world coords)
    # Format: (name, parent_index, local_translation)
    joint_defs = [
        ("Hips", -1, (0.0, 0.94, 0.0)),           # 0
        ("Spine", 0, (0.0, 0.10, 0.0)),           # 1
        ("Chest", 1, (0.0, 0.21, 0.0)),           # 2
        ("Neck", 2, (0.0, 0.292, 0.0)),           # 3
        ("Head", 3, (0.0, 0.095, -0.004)),        # 4
        ("ShoulderL", 2, (-0.228, 0.228, 0.0)),   # 5
        ("ElbowL", 5, (0.0, -0.285, 0.0)),        # 6
        ("HandL", 6, (0.0, -0.264, 0.0)),         # 7
        ("ShoulderR", 2, (0.228, 0.228, 0.0)),    # 8
        ("ElbowR", 8, (0.0, -0.285, 0.0)),        # 9
        ("HandR", 9, (0.0, -0.264, 0.0)),         # 10
        ("HipL", 0, (-0.104, -0.055, 0.0)),       # 11
        ("KneeL", 11, (0.0, -0.415, 0.0)),        # 12
        ("AnkleL", 12, (0.0, -0.40, 0.0)),        # 13
        ("HipR", 0, (0.104, -0.055, 0.0)),        # 14
        ("KneeR", 14, (0.0, -0.415, 0.0)),        # 15
        ("AnkleR", 15, (0.0, -0.40, 0.0)),        # 16
    ]

    # Compute world positions for rest-pose vertex placement & inverseBindMatrices
    world_pos = []
    for name, parent, lt in joint_defs:
        if parent == -1:
            world_pos.append(lt)
        else:
            px, py, pz = world_pos[parent]
            world_pos.append((px + lt[0], py + lt[1], pz + lt[2]))

    J_HIPS, J_SPINE, J_CHEST, J_NECK, J_HEAD = 0, 1, 2, 3, 4
    J_SHL, J_ELL, J_HNDL = 5, 6, 7
    J_SHR, J_ELR, J_HNDR = 8, 9, 10
    J_HIPL, J_KNEEL, J_ANKL = 11, 12, 13
    J_HIPR, J_KNEER, J_ANKR = 14, 15, 16

    m_skin = MeshBuilder()
    m_face = MeshBuilder()
    m_hair = MeshBuilder()
    m_shirt = MeshBuilder()
    m_cargo = MeshBuilder()
    m_black = MeshBuilder()   # Matte black backpack, straps, wristwatch, BLACK shoes
    m_sole = MeshBuilder()    # Dark charcoal shoe soles
    m_metal = MeshBuilder()   # Watch bezel / belt buckle

    # --- Torso (Unbranded beige short-sleeve crew-neck T-shirt) ---
    sp = world_pos[J_SPINE]
    ch = world_pos[J_CHEST]
    m_shirt.add_lathe(
        [(0.146, -0.015), (0.140, 0.07), (0.146, 0.14), (0.160, 0.215)],
        18, sp, (1.09, 1.0, 0.77), J_SPINE,
    )
    m_shirt.add_lathe(
        [
            (0.160, -0.02), (0.186, 0.08), (0.208, 0.175),
            (0.202, 0.24), (0.148, 0.285), (0.072, 0.305),
        ],
        20, ch, (1.14, 1.0, 0.74), J_CHEST,
    )
    # Subtle chest pectorals
    for sx in (-0.082, 0.082):
        m_shirt.add_sphere((ch[0] + sx, ch[1] + 0.168, ch[2] - 0.118), 0.088, (1.12, 0.84, 0.56), 7, 10, J_CHEST)

    # --- Neck & Head (sculpted anatomy + curly hair + beard + portrait UV projection) ---
    nk = world_pos[J_NECK]
    hd = world_pos[J_HEAD]
    m_skin.add_lathe([(0.068, -0.01), (0.056, 0.04), (0.052, 0.088), (0.056, 0.11)], 16, nk, (1, 1, 1), J_NECK)
    m_skin.add_lathe(
        [
            (0.018, 0.0), (0.056, 0.018), (0.074, 0.048), (0.088, 0.09),
            (0.098, 0.135), (0.102, 0.18), (0.092, 0.222), (0.058, 0.248), (0.012, 0.256),
        ],
        22, hd, (0.93, 1.0, 1.08), J_HEAD,
    )
    # Ears
    for sx in (-0.09, 0.09):
        m_skin.add_sphere((hd[0] + sx, hd[1] + 0.118, hd[2] + 0.01), 0.025, (0.36, 1.18, 0.72), 6, 8, J_HEAD)
    # Sculpted nose tip/bridge protruding naturally in depth
    m_skin.add_sphere((hd[0], hd[1] + 0.095, hd[2] - 0.110), 0.0135, (1.06, 0.82, 1.0), 7, 9, J_HEAD)
    # Feathered portrait UV projection
    m_face.add_face_projection_patch(hd, J_HEAD)

    # Sculpted curly dark hair volume & messy fringe
    rng = random.Random(918273)
    m_hair.add_sphere((hd[0], hd[1] + 0.165, hd[2] + 0.018), 0.106, (0.96, 0.94, 1.1), 9, 14, J_HEAD)
    m_hair.add_sphere((hd[0], hd[1] + 0.125, hd[2] + 0.048), 0.094, (0.94, 1.04, 0.8), 8, 12, J_HEAD)
    for i in range(28):
        ang = (i / 28.0) * math.pi * 2.0
        ring = i % 3
        rad = 0.072 + ring * 0.016
        cx = hd[0] + math.sin(ang) * rad * 0.96
        cz = hd[2] + math.cos(ang) * rad * 1.05 + 0.012
        cy = hd[1] + 0.236 - ring * 0.022 + (rng.random() - 0.5) * 0.015
        m_hair.add_sphere((cx, cy, cz), 0.029 + rng.random() * 0.01, (1.08, 0.82, 1.0), 6, 8, J_HEAD)
    for fx, fy, fz, fr in [
        (-0.068, 0.184, -0.068, 0.026), (-0.044, 0.194, -0.086, 0.028), (-0.016, 0.190, -0.095, 0.030),
        (0.014, 0.196, -0.094, 0.029), (0.042, 0.192, -0.086, 0.027), (0.068, 0.182, -0.068, 0.025),
        (-0.032, 0.214, -0.082, 0.027), (0.004, 0.222, -0.086, 0.031), (0.036, 0.212, -0.080, 0.028),
    ]:
        m_hair.add_sphere((hd[0] + fx, hd[1] + fy, hd[2] + fz), fr, (1.12, 0.76, 0.95), 6, 8, J_HEAD)
    # Short jawline beard & chin beard
    m_hair.add_sphere((hd[0], hd[1] + 0.022, hd[2] - 0.056), 0.04, (1.22, 0.56, 0.92), 6, 9, J_HEAD)
    for side in (-1, 1):
        for i in range(4):
            t = i / 3.0
            m_hair.add_sphere(
                (hd[0] + side * (0.042 + t * 0.036), hd[1] + 0.028 + t * 0.066, hd[2] - 0.06 + t * 0.052),
                0.016 - t * 0.002, (0.85, 0.72, 1.15), 5, 7, J_HEAD,
            )

    # --- Arms (Short beige sleeves + bare tanned biceps/forearms/hands + left wristwatch) ---
    for side, j_sh, j_el, j_hn in [(-1, J_SHL, J_ELL, J_HNDL), (1, J_SHR, J_ELR, J_HNDR)]:
        sw = world_pos[j_sh]
        ew = world_pos[j_el]
        hw = world_pos[j_hn]
        # Deltoid + short T-shirt sleeve
        m_shirt.add_sphere((sw[0] - side * 0.006, sw[1] - 0.006, sw[2]), 0.068, (0.95, 1.12, 0.96), 7, 10, j_sh)
        m_shirt.add_lathe([(0.062, -0.145), (0.066, -0.115), (0.065, -0.05), (0.063, 0.0)], 14, sw, (0.96, 1.0, 1.05), j_sh)
        # Bare tanned upper arm, elbow, forearm, wrist & hand
        m_skin.add_lathe([(0.044, -0.285), (0.056, -0.18), (0.062, -0.08), (0.061, 0.0)], 14, sw, (0.94, 1.0, 1.05), j_sh)
        m_skin.add_sphere(ew, 0.045, (1, 1, 1), 6, 9, j_el)
        m_skin.add_lathe([(0.031, -0.245), (0.040, -0.16), (0.050, -0.05), (0.045, 0.0)], 14, ew, (0.94, 1.0, 1.04), j_el)
        m_skin.add_box((hw[0], hw[1] - 0.042, hw[2]), (0.058, 0.082, 0.026), j_hn)
        # Matte black rugged wristwatch on LEFT wrist, slim dark wristband on RIGHT wrist
        if side == -1:
            m_black.add_lathe([(0.0365, -0.241), (0.0355, -0.215)], 14, ew, (1, 1, 1), j_el)
            m_black.add_box((ew[0] - 0.036, ew[1] - 0.228, ew[2] - 0.008), (0.017, 0.038, 0.038), j_el)
            m_metal.add_box((ew[0] - 0.045, ew[1] - 0.228, ew[2] - 0.008), (0.003, 0.030, 0.030), j_el)
            m_metal.add_box((ew[0] - 0.037, ew[1] - 0.210, ew[2] - 0.018), (0.006, 0.006, 0.006), j_el)
            m_metal.add_box((ew[0] - 0.037, ew[1] - 0.210, ew[2] + 0.002), (0.006, 0.006, 0.006), j_el)
        else:
            m_black.add_lathe([(0.035, -0.237), (0.034, -0.219)], 12, ew, (1, 1, 1), j_el)

    # --- Matte Black Tactical MOLLE Backpack & Ribbed Shoulder Straps ---
    m_black.add_box((ch[0], ch[1] + 0.125, ch[2] + 0.196), (0.278, 0.365, 0.128), J_CHEST)
    m_black.add_box((ch[0], ch[1] + 0.222, ch[2] + 0.258), (0.225, 0.115, 0.046), J_CHEST)
    m_black.add_box((ch[0], ch[1] + 0.062, ch[2] + 0.262), (0.232, 0.170, 0.056), J_CHEST)
    # 4 horizontal MOLLE webbing rows + 2 vertical compression straps + buckles
    for row in range(4):
        m_metal.add_box((ch[0], ch[1] + 0.012 + row * 0.042, ch[2] + 0.292), (0.215, 0.014, 0.010), J_CHEST)
    for sx in (-0.085, 0.085):
        m_black.add_box((ch[0] + sx, ch[1] + 0.128, ch[2] + 0.288), (0.018, 0.340, 0.012), J_CHEST)
        m_metal.add_box((ch[0] + sx, ch[1] + 0.165, ch[2] + 0.295), (0.026, 0.028, 0.018), J_CHEST)
    # Side cinch pockets
    for px in (-0.145, 0.145):
        m_black.add_box((ch[0] + px, ch[1] + 0.060, ch[2] + 0.198), (0.036, 0.140, 0.094), J_CHEST)
        m_metal.add_box((ch[0] + px, ch[1] + 0.190, ch[2] + 0.200), (0.042, 0.014, 0.105), J_CHEST)
    # Contoured padded ribbed shoulder straps with chest webbing loops
    for sx in (-0.118, 0.118):
        m_black.add_box((ch[0] + sx, ch[1] + 0.155, ch[2] - 0.146), (0.040, 0.290, 0.022), J_CHEST)
        m_black.add_box((ch[0] + sx * 0.98, ch[1] + 0.278, ch[2] - 0.010), (0.044, 0.026, 0.215), J_CHEST)
        for w in range(3):
            m_metal.add_box((ch[0] + sx, ch[1] + 0.230 - w * 0.048, ch[2] - 0.162), (0.044, 0.010, 0.008), J_CHEST)

    # --- Pelvis & Washed Charcoal-Brown Cargo Pants + Pleated Pockets & Stacked Cuffs ---
    hp = world_pos[J_HIPS]
    m_cargo.add_lathe(
        [(0.085, -0.105), (0.148, -0.06), (0.168, 0.0), (0.162, 0.065), (0.144, 0.105)],
        18, hp, (1.1, 1.0, 0.78), J_HIPS,
    )
    m_black.add_lathe([(0.176, 0.05), (0.172, 0.095)], 18, hp, (1.08, 1.0, 0.81), J_HIPS)
    m_metal.add_box((hp[0], hp[1] + 0.072, hp[2] - 0.144), (0.056, 0.044, 0.024), J_HIPS)

    for side, j_hip, j_kn, j_an in [(-1, J_HIPL, J_KNEEL, J_ANKL), (1, J_HIPR, J_KNEER, J_ANKR)]:
        hiw = world_pos[j_hip]
        knw = world_pos[j_kn]
        anw = world_pos[j_an]
        m_cargo.add_lathe([(0.058, -0.415), (0.072, -0.28), (0.089, -0.13), (0.094, 0.0)], 16, hiw, (0.96, 1.0, 1.05), j_hip)
        # Pleated outer thigh cargo pocket, top flap & snap button
        m_cargo.add_box((hiw[0] + side * 0.089, hiw[1] - 0.222, hiw[2]), (0.028, 0.155, 0.108), j_hip)
        m_cargo.add_box((hiw[0] + side * 0.092, hiw[1] - 0.230, hiw[2]), (0.032, 0.125, 0.014), j_hip)
        m_cargo.add_box((hiw[0] + side * 0.092, hiw[1] - 0.152, hiw[2]), (0.032, 0.036, 0.112), j_hip)
        m_metal.add_box((hiw[0] + side * 0.109, hiw[1] - 0.158, hiw[2]), (0.006, 0.010, 0.010), j_hip)
        # Knee, calf & stacked cuff fold above shoe
        m_cargo.add_sphere(knw, 0.058, (1, 1, 1), 6, 9, j_kn)
        m_cargo.add_lathe([(0.042, -0.40), (0.052, -0.28), (0.068, -0.15), (0.06, -0.03), (0.057, 0.0)], 16, knw, (0.94, 1.0, 1.08), j_kn)
        m_cargo.add_lathe([(0.056, 0.045), (0.059, 0.062), (0.050, 0.078)], 14, anw, (1, 1, 1), j_an)
        # Explicit BLACK sneakers/shoes + lace ridge + charcoal sole flush at y = 0.0
        m_black.add_lathe([(0.048, -0.022), (0.050, 0.058)], 14, anw, (1, 1, 1), j_an)
        m_black.add_box((anw[0], anw[1] - 0.028, anw[2] - 0.048), (0.094, 0.060, 0.195), j_an)
        m_black.add_sphere((anw[0], anw[1] - 0.036, anw[2] - 0.128), 0.046, (0.98, 0.62, 1.18), 7, 10, j_an)
        m_sole.add_box((anw[0], anw[1] + 0.004, anw[2] - 0.072), (0.044, 0.016, 0.068), j_an)
        m_sole.add_box((anw[0], 0.013, anw[2] - 0.054), (0.102, 0.026, 0.232), j_an)

    # ===== Binary Buffer Packing =====
    bin_buf = bytearray()
    buffer_views = []
    accessors = []

    def append_bytes(data: bytes, target=None) -> int:
        while len(bin_buf) % 4 != 0:
            bin_buf.append(0)
        offset = len(bin_buf)
        bin_buf.extend(data)
        bv = {"buffer": 0, "byteOffset": offset, "byteLength": len(data)}
        if target is not None:
            bv["target"] = target
        idx = len(buffer_views)
        buffer_views.append(bv)
        return idx

    def add_accessor(bv_idx, comp_type, count, acc_type, min_v=None, max_v=None):
        acc = {
            "bufferView": bv_idx,
            "componentType": comp_type,
            "count": count,
            "type": acc_type,
        }
        if min_v is not None:
            acc["min"] = min_v
        if max_v is not None:
            acc["max"] = max_v
        idx = len(accessors)
        accessors.append(acc)
        return idx

    # Embed PNG textures
    def embed_png(filename):
        path = os.path.join(TEX_DIR, filename)
        with open(path, "rb") as f:
            raw = f.read()
        bv = append_bytes(raw)
        return {"bufferView": bv, "mimeType": "image/png", "name": filename}

    images = [
        embed_png("hero_face_uv.png"),
        embed_png("hero_skin_albedo.png"),
        embed_png("hero_tshirt_albedo.png"),
        embed_png("hero_cargo_albedo.png"),
        embed_png("hero_gear_albedo.png"),
    ]
    samplers = [{"magFilter": 9729, "minFilter": 9987, "wrapS": 10497, "wrapT": 10497}]
    textures = [{"source": i, "sampler": 0} for i in range(len(images))]

    materials = [
        {"name": "HeroFaceUV", "pbrMetallicRoughness": {"baseColorTexture": {"index": 0}, "metallicFactor": 0.0, "roughnessFactor": 0.62}},
        {"name": "HeroSkin", "pbrMetallicRoughness": {"baseColorTexture": {"index": 1}, "metallicFactor": 0.0, "roughnessFactor": 0.58}},
        {"name": "HeroHairBeard", "pbrMetallicRoughness": {"baseColorFactor": [0.075, 0.068, 0.085, 1.0], "metallicFactor": 0.06, "roughnessFactor": 0.78}},
        {"name": "HeroBeigeTShirt", "pbrMetallicRoughness": {"baseColorTexture": {"index": 2}, "metallicFactor": 0.02, "roughnessFactor": 0.90}},
        {"name": "HeroCargoPants", "pbrMetallicRoughness": {"baseColorTexture": {"index": 3}, "metallicFactor": 0.02, "roughnessFactor": 0.90}},
        {"name": "HeroBlackShoesAndPack", "pbrMetallicRoughness": {"baseColorTexture": {"index": 4}, "metallicFactor": 0.08, "roughnessFactor": 0.56}},
        {"name": "HeroShoeSole", "pbrMetallicRoughness": {"baseColorFactor": [0.14, 0.15, 0.17, 1.0], "metallicFactor": 0.04, "roughnessFactor": 0.86}},
        {"name": "HeroWatchMetal", "pbrMetallicRoughness": {"baseColorFactor": [0.42, 0.44, 0.48, 1.0], "metallicFactor": 0.85, "roughnessFactor": 0.25}},
    ]

    # Inverse bind matrices (column-major 4x4 translation inverse of world_pos)
    ibm_bytes = bytearray()
    for (wx, wy, wz) in world_pos:
        mat = [
            1.0, 0.0, 0.0, 0.0,
            0.0, 1.0, 0.0, 0.0,
            0.0, 0.0, 1.0, 0.0,
            -wx, -wy, -wz, 1.0,
        ]
        ibm_bytes.extend(struct.pack("<16f", *mat))
    ibm_acc = add_accessor(append_bytes(bytes(ibm_bytes)), 5126, len(joint_defs), "MAT4")

    # Pack mesh primitives
    parts = [
        (m_face, 0),
        (m_skin, 1),
        (m_hair, 2),
        (m_shirt, 3),
        (m_cargo, 4),
        (m_black, 5),
        (m_sole, 6),
        (m_metal, 7),
    ]
    primitives = []
    for mb, mat_idx in parts:
        vc = len(mb.pos)
        pos_b = b"".join(struct.pack("<3f", *p) for p in mb.pos)
        nrm_b = b"".join(struct.pack("<3f", *n) for n in mb.norm)
        uv_b = b"".join(struct.pack("<2f", *t) for t in mb.uv)
        jnt_b = b"".join(struct.pack("<4B", *j) for j in mb.joints)
        wgt_b = b"".join(struct.pack("<4f", *w) for w in mb.weights)
        use_u32 = vc > 65535
        idx_fmt = "<I" if use_u32 else "<H"
        idx_comp = 5125 if use_u32 else 5123
        idx_b = b"".join(struct.pack(idx_fmt, i) for i in mb.indices)

        xs = [p[0] for p in mb.pos]
        ys = [p[1] for p in mb.pos]
        zs = [p[2] for p in mb.pos]

        primitives.append({
            "attributes": {
                "POSITION": add_accessor(append_bytes(pos_b, 34962), 5126, vc, "VEC3", [min(xs), min(ys), min(zs)], [max(xs), max(ys), max(zs)]),
                "NORMAL": add_accessor(append_bytes(nrm_b, 34962), 5126, vc, "VEC3"),
                "TEXCOORD_0": add_accessor(append_bytes(uv_b, 34962), 5126, vc, "VEC2"),
                "JOINTS_0": add_accessor(append_bytes(jnt_b, 34962), 5121, vc, "VEC4"),
                "WEIGHTS_0": add_accessor(append_bytes(wgt_b, 34962), 5126, vc, "VEC4"),
            },
            "indices": add_accessor(append_bytes(idx_b, 34963), idx_comp, len(mb.indices), "SCALAR"),
            "material": mat_idx,
        })

    # Scene graph nodes: 0..16 = skeleton joints, 17 = skinned mesh node
    nodes = []
    children_map = {i: [] for i in range(len(joint_defs))}
    for idx, (name, parent, lt) in enumerate(joint_defs):
        if parent >= 0:
            children_map[parent].append(idx)
    for idx, (name, parent, lt) in enumerate(joint_defs):
        nd = {
            "name": name,
            "translation": [lt[0], lt[1], lt[2]],
            "rotation": [0.0, 0.0, 0.0, 1.0],
        }
        if children_map[idx]:
            nd["children"] = children_map[idx]
        nodes.append(nd)

    mesh_node_idx = len(nodes)
    nodes.append({"name": "FeniHeroSurvivorMesh", "mesh": 0, "skin": 0})

    # ===== 11 Named Skeletal Animations =====
    def make_clip(name, duration, samples, pose_fn):
        times = [duration * (i / (samples - 1)) for i in range(samples)]
        t_b = b"".join(struct.pack("<f", t) for t in times)
        t_acc = add_accessor(append_bytes(t_b), 5126, samples, "SCALAR", [times[0]], [times[-1]])

        anim_samplers = []
        channels = []
        rot_tracks = {}
        pos_tracks = {}
        for t in times:
            u = t / max(1e-6, duration)
            rots, pos_overrides = pose_fn(u, t)
            for j, eul in rots.items():
                rot_tracks.setdefault(j, []).append(quat_from_euler_xyz(*eul))
            for j, pv in pos_overrides.items():
                pos_tracks.setdefault(j, []).append(pv)

        for j, qlist in rot_tracks.items():
            qb = b"".join(struct.pack("<4f", *q) for q in qlist)
            q_acc = add_accessor(append_bytes(qb), 5126, samples, "VEC4")
            s_idx = len(anim_samplers)
            anim_samplers.append({"input": t_acc, "interpolation": "LINEAR", "output": q_acc})
            channels.append({"sampler": s_idx, "target": {"node": j, "path": "rotation"}})
        for j, plist in pos_tracks.items():
            pb = b"".join(struct.pack("<3f", *p) for p in plist)
            p_acc = add_accessor(append_bytes(pb), 5126, samples, "VEC3")
            s_idx = len(anim_samplers)
            anim_samplers.append({"input": t_acc, "interpolation": "LINEAR", "output": p_acc})
            channels.append({"sampler": s_idx, "target": {"node": j, "path": "translation"}})
        return {"name": name, "samplers": anim_samplers, "channels": channels}

    def idle_pose(u, t):
        br = math.sin(u * math.pi * 2.0)
        return (
            {
                J_SPINE: (0.02 + br * 0.012, 0.0, 0.0),
                J_CHEST: (br * 0.018, -0.05, 0.0),
                J_HEAD: (-br * 0.01, math.sin(u * math.pi * 2.0) * 0.05, 0.0),
                J_SHL: (0.05, 0.08, -0.14),
                J_ELL: (0.28 + br * 0.02, 0.0, 0.0),
                J_SHR: (0.08, -0.08, 0.14),
                J_ELR: (0.30 + br * 0.02, 0.0, 0.0),
                J_HIPL: (0.03, 0.06, -0.035),
                J_HIPR: (-0.04, -0.08, 0.035),
                J_KNEEL: (-0.05, 0.0, 0.0),
                J_KNEER: (-0.02, 0.0, 0.0),
            },
            {J_HIPS: (0.0, 0.94 + br * 0.006, 0.0)},
        )

    def gait_pose(amp_leg, amp_arm, lean, bob, knee_lift):
        def fn(u, t):
            p = u * math.pi * 2.0
            s, c = math.sin(p), math.cos(p)
            dbl = math.cos(p * 2.0)
            return (
                {
                    J_HIPS: (0.0, s * 0.08, -s * 0.035),
                    J_SPINE: (lean, -s * 0.06, s * 0.02),
                    J_CHEST: (0.02, -s * 0.11, 0.0),
                    J_HEAD: (-lean * 0.4, s * 0.05, 0.0),
                    J_HIPL: (s * amp_leg, 0.0, -0.03),
                    J_HIPR: (-s * amp_leg, 0.0, 0.03),
                    J_KNEEL: (-max(0.0, -c) * knee_lift - 0.05, 0.0, 0.0),
                    J_KNEER: (-max(0.0, c) * knee_lift - 0.05, 0.0, 0.0),
                    J_ANKL: (s * 0.18, 0.0, 0.0),
                    J_ANKR: (-s * 0.18, 0.0, 0.0),
                    J_SHL: (s * amp_arm, 0.05, -0.12),
                    J_SHR: (-s * amp_arm, -0.05, 0.12),
                    J_ELL: (0.35 + max(0.0, s) * 0.35, 0.0, 0.0),
                    J_ELR: (0.35 + max(0.0, -s) * 0.35, 0.0, 0.0),
                },
                {J_HIPS: (s * 0.022, 0.94 + dbl * bob, 0.0)},
            )
        return fn

    def jump_pose(u, t):
        arc = math.sin(u * math.pi)
        return (
            {
                J_SPINE: (0.08 * arc, 0.0, 0.0),
                J_HIPL: (0.45 * arc, 0.0, -0.04),
                J_HIPR: (-0.30 * arc, 0.0, 0.04),
                J_KNEEL: (-0.68 * arc, 0.0, 0.0),
                J_KNEER: (-0.38 * arc, 0.0, 0.0),
                J_SHL: (-0.5 * arc, 0.0, -0.26 * arc - 0.1),
                J_SHR: (-0.35 * arc, 0.0, 0.26 * arc + 0.1),
            },
            {J_HIPS: (0.0, 0.94 + arc * 0.38, 0.0)},
        )

    def land_pose(u, t):
        sq = math.sin(u * math.pi)
        return (
            {
                J_SPINE: (0.18 * sq, 0.0, 0.0),
                J_HIPL: (0.30 * sq, 0.0, -0.04),
                J_HIPR: (0.30 * sq, 0.0, 0.04),
                J_KNEEL: (-0.55 * sq, 0.0, 0.0),
                J_KNEER: (-0.55 * sq, 0.0, 0.0),
                J_ANKL: (0.24 * sq, 0.0, 0.0),
                J_ANKR: (0.24 * sq, 0.0, 0.0),
            },
            {J_HIPS: (0.0, 0.94 - 0.16 * sq, 0.0)},
        )

    def crouch_pose(u, t):
        br = math.sin(u * math.pi * 2.0) * 0.01
        return (
            {
                J_SPINE: (0.28 + br, 0.0, 0.0),
                J_CHEST: (0.05, 0.0, 0.0),
                J_HEAD: (-0.22, 0.0, 0.0),
                J_HIPL: (0.58, 0.04, -0.05),
                J_HIPR: (0.46, -0.04, 0.05),
                J_KNEEL: (-0.95, 0.0, 0.0),
                J_KNEER: (-0.82, 0.0, 0.0),
                J_ANKL: (0.36, 0.0, 0.0),
                J_ANKR: (0.34, 0.0, 0.0),
                J_SHL: (0.65, 0.32, -0.14),
                J_SHR: (0.72, -0.08, 0.12),
                J_ELL: (0.65, 0.0, 0.0),
                J_ELR: (0.55, 0.0, 0.0),
            },
            {J_HIPS: (0.0, 0.65 + br * 0.4, 0.0)},
        )

    def aim_pose(u, t):
        sway = math.sin(u * math.pi * 2.0) * 0.012
        return (
            {
                J_SPINE: (0.06, -0.08, 0.0),
                J_CHEST: (0.0, 0.08, 0.0),
                J_HEAD: (-0.04, 0.0, 0.0),
                J_SHR: (1.16 + sway, -0.10, 0.12),
                J_ELR: (0.34, 0.0, 0.0),
                J_SHL: (1.12 + sway, 0.52, -0.14),
                J_ELL: (0.56, 0.0, 0.0),
                J_HIPL: (0.08, 0.08, -0.04),
                J_HIPR: (-0.06, -0.10, 0.04),
            },
            {J_HIPS: (0.0, 0.94, 0.0)},
        )

    def shoot_pose(u, t):
        kick = math.exp(-u * 6.0) * math.sin(min(1.0, u * 5.0) * math.pi * 0.5)
        return (
            {
                J_SPINE: (0.06 + kick * 0.14, -0.08, 0.0),
                J_CHEST: (-kick * 0.08, 0.08, 0.0),
                J_SHR: (1.16 - kick * 0.24, -0.10, 0.12),
                J_ELR: (0.34 + kick * 0.18, 0.0, 0.0),
                J_SHL: (1.12 - kick * 0.20, 0.52, -0.14),
                J_ELL: (0.56 + kick * 0.16, 0.0, 0.0),
            },
            {J_HIPS: (0.0, 0.94, kick * 0.04)},
        )

    def reload_pose(u, t):
        dip = math.sin(u * math.pi)
        wave = math.sin(u * math.pi * 4.0) * 0.12 * dip
        return (
            {
                J_SPINE: (0.10 * dip, 0.0, 0.0),
                J_HEAD: (0.18 * dip, -0.08 * dip, 0.0),
                J_SHR: (0.78 - 0.18 * dip, -0.14, 0.14),
                J_ELR: (0.68 + 0.15 * dip, 0.0, 0.0),
                J_SHL: (0.75 + wave, 0.42, -0.16),
                J_ELL: (1.05 + wave * 0.5, 0.0, 0.0),
            },
            {J_HIPS: (0.0, 0.94 - 0.03 * dip, 0.0)},
        )

    def death_pose(u, t):
        e = u * u * (3.0 - 2.0 * u)
        return (
            {
                J_HIPS: (-1.52 * e, 0.0, 0.12 * e),
                J_SPINE: (0.12 * e, 0.0, 0.0),
                J_SHL: (0.35 * e, 0.0, -0.82 * e),
                J_SHR: (0.28 * e, 0.0, 0.88 * e),
                J_ELL: (0.35 * e, 0.0, 0.0),
                J_ELR: (0.28 * e, 0.0, 0.0),
                J_KNEEL: (-0.22 * e, 0.0, 0.0),
                J_KNEER: (-0.34 * e, 0.0, 0.0),
            },
            {J_HIPS: (0.0, 0.94 * (1.0 - e) + 0.14 * e, 0.0)},
        )

    animations = [
        make_clip("Idle", 2.4, 17, idle_pose),
        make_clip("Walk", 1.0, 17, gait_pose(0.48, 0.42, 0.06, 0.025, 0.68)),
        make_clip("Run", 0.68, 17, gait_pose(0.68, 0.64, 0.14, 0.038, 0.92)),
        make_clip("Sprint", 0.52, 17, gait_pose(0.84, 0.78, 0.24, 0.048, 1.08)),
        make_clip("Jump", 0.65, 13, jump_pose),
        make_clip("Land", 0.42, 11, land_pose),
        make_clip("Crouch", 1.8, 13, crouch_pose),
        make_clip("Aim", 1.6, 13, aim_pose),
        make_clip("Shoot", 0.32, 11, shoot_pose),
        make_clip("Reload", 1.4, 17, reload_pose),
        make_clip("Death", 1.1, 15, death_pose),
    ]

    gltf = {
        "asset": {
            "version": "2.0",
            "generator": "DON'T LOOK BEHIND Hero GLB Pipeline (Python 3 stdlib)",
        },
        "scene": 0,
        "scenes": [{"name": "FeniHeroSurvivor", "nodes": [0, mesh_node_idx]}],
        "nodes": nodes,
        "skins": [
            {
                "name": "FeniHeroSkeleton",
                "joints": list(range(len(joint_defs))),
                "skeleton": 0,
                "inverseBindMatrices": ibm_acc,
            }
        ],
        "meshes": [{"name": "FeniHeroSurvivor", "primitives": primitives}],
        "materials": materials,
        "textures": textures,
        "images": images,
        "samplers": samplers,
        "animations": animations,
        "bufferViews": buffer_views,
        "accessors": accessors,
        "buffers": [{"byteLength": len(bin_buf)}],
    }

    json_bytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    while len(json_bytes) % 4 != 0:
        json_bytes += b" "
    while len(bin_buf) % 4 != 0:
        bin_buf.append(0)

    total_len = 12 + 8 + len(json_bytes) + 8 + len(bin_buf)
    os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
    with open(OUT_GLB, "wb") as f:
        f.write(struct.pack("<III", 0x46546C67, 2, total_len))  # 'glTF', v2
        f.write(struct.pack("<II", len(json_bytes), 0x4E4F534A))  # 'JSON'
        f.write(json_bytes)
        f.write(struct.pack("<II", len(bin_buf), 0x004E4942))  # 'BIN\0'
        f.write(bin_buf)

    total_verts = sum(len(m.pos) for m, _ in parts)
    total_tris = sum(len(m.indices) // 3 for m, _ in parts)
    print(f"Wrote {OUT_GLB}")
    print(f"  Size: {total_len:,} bytes ({total_len / 1024:.1f} KB)")
    print(f"  Verts: {total_verts:,} | Tris: {total_tris:,} | Joints: {len(joint_defs)}")
    print(f"  Textures: {len(images)} embedded PNGs | Animations: {len(animations)}")
    print(f"  Clips: {[a['name'] for a in animations]}")


if __name__ == "__main__":
    build_glb()
