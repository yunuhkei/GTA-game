# Bakes the CC0 Quaternius animated characters (FBX) into src/96_npcdata.js for the game's own CPU skinner.
#   python -I tools/blender/bake_chars.py <folder with the FBX files> <out.js> [preview.json]
# Per model: positions, normals, material ids, 4 bone indices + weights, triangles.
# Per skeleton: for each clip and frame the 3x4 SKINNING matrix of every deform bone (pose * inverse rest), in game space.
# Game space: metres, y up, the person faces -z, +x is their right, feet on y = 0, 1.8 m tall.
import bpy, sys, os, json, math, base64, struct
from mathutils import Matrix, Vector
src, out = sys.argv[1], sys.argv[2]
prev = sys.argv[3] if len(sys.argv) > 3 else None
MODELS = [  # (key, file, skeleton, role)
    ('mCasual', 'Animated Men Characters - Feb 2019/FBX/Male_Casual.fbx', 'men', 'low'),
    ('mLong', 'Animated Men Characters - Feb 2019/FBX/Male_LongSleeve.fbx', 'men', 'low'),
    ('mShirt', 'Animated Men Characters - Feb 2019/FBX/Male_Shirt.fbx', 'men', 'low'),
    ('mSuit', 'Animated Men Characters - Feb 2019/FBX/Male_Suit.fbx', 'men', 'low'),
    ('fCasual', 'Animated Women Characters - Feb 2019/FBX/Female_Casual.fbx', 'women', 'low'),
    ('fDress', 'Animated Women Characters - Feb 2019/FBX/Female_Dress.fbx', 'women', 'low'),
    ('fTank', 'Animated Women Characters - Feb 2019/FBX/Female_TankTop.fbx', 'women', 'low'),
    ('fAlt', 'Animated Women Characters - Feb 2019/FBX/Female_Alternative.fbx', 'women', 'low'),
    ('hero', 'Animated Men Characters - Feb 2019/FBX/Smooth_Male_Casual.fbx', 'men', 'hero'),
    ('heroF', 'Animated Women Characters - Feb 2019/FBX/Smooth_Female_Casual.fbx', 'women', 'hero'),
]
CLIPS = ['Idle', 'Walk', 'Run', 'Jump', 'RunningJump', 'Punch', 'Death', 'Sitting']
SLOT = {'Skin': 0, 'Hair': 1, 'Hair2': 1, 'HairBase': 1, 'Eyebrows': 1, 'Shirt': 2, 'Dress': 2, 'Shirt2': 7, 'Jacket': 7, 'LightJacket': 7,
        'Pants': 3, 'Shoes': 4, 'Eyes': 5, 'Socks': 6}   # anything else keeps its own colour (slot 8+)
def load(path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=path)
    ms = [o for o in bpy.data.objects if o.type == 'MESH']; ar = [o for o in bpy.data.objects if o.type == 'ARMATURE'][0]
    return ms, ar
def frame_to_game(ms, ar):
    """returns A: 4x4 world(blender) -> game, from the rest mesh"""
    ar.data.pose_position = 'REST'; bpy.context.view_layer.update()
    pts = []; eyes = []
    for o in ms:
        for v in o.data.vertices: pts.append(o.matrix_world @ v.co)
        for i, m in enumerate(o.data.materials):
            if m.name == 'Eyes':
                for p in o.data.polygons:
                    if p.material_index == i:
                        for k in p.vertices: eyes.append(o.matrix_world @ o.data.vertices[k].co)
    zmin = min(p.z for p in pts); zmax = max(p.z for p in pts); s = 1.8 / (zmax - zmin)
    cx = sum(p.x for p in pts) / len(pts); cy = sum(p.y for p in pts) / len(pts)
    ex = sum(p.x for p in eyes) / len(eyes); ey = sum(p.y for p in eyes) / len(eyes)
    f = Vector((ex - cx, ey - cy, 0)); f.normalize()   # eyes sit in front of the body centre
    up = Vector((0, 0, 1)); r = f.cross(up)
    A = Matrix(((r.x, r.y, r.z, 0), (0, 0, 1, 0), (-f.x, -f.y, -f.z, 0), (0, 0, 0, 1)))
    A = Matrix.Scale(s, 4) @ A
    A[3][3] = 1
    # put the feet on y = 0 and the middle on x = z = 0
    c = A @ Vector((cx, cy, zmin)); A = Matrix.Translation((-c.x, -c.y, -c.z)) @ A
    return A, f
def deform_bones(ms, ar):
    names = set()
    for o in ms:
        for g in o.vertex_groups: names.add(g.name)
    return sorted(b.name for b in ar.data.bones if b.name in names)
def b64(b): return base64.b64encode(b).decode()
result = {'models': [], 'skel': {}}
skel_seen = {}
preview = None
for key, rel, sk, role in MODELS:
    ms, ar = load(os.path.join(src, rel))
    A, f = frame_to_game(ms, ar)
    bones = deform_bones(ms, ar)
    ref = skel_seen.get(sk)
    own = None
    if ref is not None:
        assert ref[0] == bones, ('deform bone list differs for ' + key, ref[0], bones)
        # the rest pose must match the skeleton the clips were baked on, else bake this model's own clips
        rest = [(A @ (ar.matrix_world @ ar.data.bones[b].matrix_local)).to_translation()[:] for b in bones]
        err = max(max(abs(a - b) for a, b in zip(p, q)) for p, q in zip(rest, ref[1]))
        print(key, 'rest pose differs from', sk, 'by at most %.3f m' % err)
        if err > 0.02: own = key
    if ref is None or own:
        skn = own or sk
        if ref is None: skel_seen[sk] = (bones, [(A @ (ar.matrix_world @ ar.data.bones[b].matrix_local)).to_translation()[:] for b in bones])
        arm = ar
        arm.data.pose_position = 'POSE'
        clips = {}
        acts = {a.name.split('|')[-1].replace('Man_', '').replace('Woman_', '').replace('Female_', '').replace('Human_', ''): a for a in bpy.data.actions}
        Ai = A.inverted()
        for cn in CLIPS:
            act = next((a for n, a in acts.items() if n.lower() == cn.lower()), None)
            if act is None: print('  missing clip', cn); continue
            if arm.animation_data is None: arm.animation_data_create()
            arm.animation_data.action = act
            if hasattr(arm.animation_data, 'action_slot') and act.slots: arm.animation_data.action_slot = act.slots[0]
            f0, f1 = int(act.frame_range[0]), int(act.frame_range[1])
            if cn == 'Sitting': f1 = f0
            buf = bytearray(); n = 0; fz = []
            for fr in range(f0, f1 + 1):
                bpy.context.scene.frame_set(fr); bpy.context.view_layer.update()
                for bn in bones:
                    pb = arm.pose.bones[bn]; bb = arm.data.bones[bn]
                    Mw = (arm.matrix_world @ pb.matrix) @ (arm.matrix_world @ bb.matrix_local).inverted()
                    Mg = A @ Mw @ Ai
                    for r in range(3):
                        for c in range(4):
                            q = 8192 if c == 3 else 16384
                            buf += struct.pack('<h', max(-32767, min(32767, int(round(Mg[r][c] * q)))))
                fz.append((A @ (arm.matrix_world @ arm.pose.bones['Foot.L'].head)).z)
                n += 1
            T = n / bpy.context.scene.render.fps
            vref = (max(fz) - min(fz)) / (T / 2) if n > 2 else 0
            clips[cn] = {'n': n, 'fps': bpy.context.scene.render.fps, 'v': round(vref, 2), 'd': b64(bytes(buf))}
        result['skel'][skn] = {'bones': bones, 'clips': clips}
        print('  baked', skn, {k: (v['n'], v['v']) for k, v in clips.items()})
        arm.animation_data.action = None; arm.data.pose_position = 'REST'; bpy.context.scene.frame_set(1); bpy.context.view_layer.update()
        if own: sk = own
    elif False: pass
    # ---- mesh (rest pose), one list of triangles
    ar.data.pose_position = 'REST'; bpy.context.view_layer.update()
    P = []; N = []; MID = []; BI = []; BW = []; IDX = []
    matslots = []; fixed = {}
    for o in ms:
        me = o.data; me.calc_loop_triangles()
        mats = [m.name for m in me.materials]
        base = len(P)
        # split vertices per material so each vertex has one material, and per smooth/flat normal via corner normals
        vmap = {}
        gnames = [g.name for g in o.vertex_groups]
        for t in me.loop_triangles:
            mi = t.material_index; mname = mats[mi] if mi < len(mats) else 'Skin'
            if mname not in SLOT and mname not in fixed:
                col = me.materials[mi].diffuse_color; fixed[mname] = [int(round(min(1, c ** (1/2.2)) * 255)) for c in col[:3]]
            tri = []
            for li, vi in zip(t.loops, t.vertices):
                k = (vi, mname, tuple(round(c * 24) / 24 for c in me.vertices[vi].normal))   # smooth: one vertex per (vertex, material), 3x fewer vertices to skin
                if k not in vmap:
                    v = me.vertices[vi]
                    p = A @ (o.matrix_world @ v.co); nrm = (A.to_3x3() @ (o.matrix_world.to_3x3() @ Vector(k[2]))).normalized()
                    ws = sorted(((g.weight, bones.index(gnames[g.group])) for g in v.groups if gnames[g.group] in bones), reverse=True)[:4]
                    tot = sum(w for w, _ in ws) or 1
                    ws = [(w / tot, b) for w, b in ws] + [(0, 0)] * (4 - len(ws))
                    vmap[k] = len(P); P.append(tuple(p)); N.append(tuple(nrm)); MID.append(mname); BI.append([b for _, b in ws]); BW.append([w for w, _ in ws])
                tri.append(vmap[k])
            IDX.append(tuple(tri))
    names = sorted(set(MID)); slot_of = {}
    nxt = 8
    for nme in names:
        if nme in SLOT: slot_of[nme] = SLOT[nme]
        else: slot_of[nme] = nxt; nxt += 1
    qp = 4096
    pos = b''.join(struct.pack('<hhh', *(int(round(c * qp)) for c in p)) for p in P)
    nrm = b''.join(struct.pack('<bbb', *(int(round(max(-1, min(1, c)) * 127)) for c in n)) for n in N)
    slots = bytes(slot_of[m] for m in MID)
    bi = bytes(b for row in BI for b in row)
    bw = bytes(int(round(w * 255)) for row in BW for w in row)
    idx = b''.join(struct.pack('<H', i) for t in IDX for i in t)
    result['models'].append({'key': key, 'skel': (own or sk), 'role': role, 'nv': len(P), 'ni': len(IDX) * 3, 'q': qp, 'pos': b64(pos), 'nrm': b64(nrm), 'slot': b64(slots),
                             'bi': b64(bi), 'bw': b64(bw), 'idx': b64(idx), 'fixed': {str(slot_of[k]): v for k, v in fixed.items() if k in slot_of}})
    print(key, 'verts', len(P), 'tris', len(IDX), 'slots', slot_of)
    if key == 'mCasual' and prev: preview = {'P': P, 'F': IDX, 'C': [{0:(214,170,136),1:(40,30,24),2:(60,90,160),3:(40,40,50),4:(20,20,20),5:(10,10,10),6:(220,220,220),7:(150,40,40)}.get(slot_of[m], (150,150,150)) for m in [MID[t[0]] for t in IDX]]}
open(out, 'w').write('/* generated by tools/blender/bake_chars.py from CC0 models by Quaternius: do not edit */\nconst NPCDATA = ' + json.dumps(result, separators=(',', ':')) + ';\n')
print('wrote', out, os.path.getsize(out) // 1024, 'KB')
if prev: json.dump(preview, open(prev, 'w'))
