# Builds the person mesh in Blender (bpy module) and writes src/96_humdata.js.
#   python -I tools/blender/human.py <out.js> [preview.json]
# Rest pose: metres, y up, person faces -z, +x is their right. Bones match JT in src/97_char.js.
import bpy, sys, json, math, base64, struct
out = sys.argv[1]
prev = sys.argv[2] if len(sys.argv) > 2 else None
bpy.ops.wm.read_factory_settings(use_empty=True)
BONE = dict(pelvis=0, chest=1, head=2, uaL=3, uaR=4, faL=5, faR=6, thL=7, thR=8, shL=9, shR=10, ftL=11, ftR=12)
JW = {0: (0, .93, 0), 1: (0, 1.03, 0), 2: (0, 1.53, 0), 3: (-.205, 1.45, 0), 4: (.205, 1.45, 0), 5: (-.205, 1.16, 0), 6: (.205, 1.16, 0),
      7: (-.09, .91, 0), 8: (.09, .91, 0), 9: (-.09, .47, 0), 10: (.09, .47, 0), 11: (-.09, .07, 0), 12: (.09, .07, 0)}
# slots: 0 skin 1 hair 2 top 3 bottom 4 shoes 5 dark 6 sleeveLo 7 legLo
# groups: 0 body, 1 short hair, 2 long hair, 3 cap, 4 brim
V = {}; W = {}
def v(n, x, y, z, rx, rz, **w): V[n] = ((x, y, z), (rx, rz)); W[n] = w
v('pel', 0, .95, 0, .185, .115, pelvis=1)
v('waist', 0, 1.09, 0, .16, .105, pelvis=.5, chest=.5)
v('chest', 0, 1.26, 0, .2, .125, chest=1)
v('sh', 0, 1.40, 0, .19, .112, chest=1)
v('neck', 0, 1.50, 0, .053, .053, chest=.6, head=.4)
v('jaw', 0, 1.625, -.014, .097, .108, head=1)
v('head', 0, 1.78, 0, .114, .124, head=1)
E = [('pel','waist'),('waist','chest'),('chest','sh'),('sh','neck'),('neck','jaw'),('jaw','head')]
for s, X in (('L', -1), ('R', 1)):
    v('clav'+s, X*.12, 1.42, 0, .05, .06, chest=1)
    v('shd'+s, X*.215, 1.40, 0, .064, .068, **{'ua'+s: 1})
    v('elb'+s, X*.215, 1.16, 0, .049, .051, **{'ua'+s: .5, 'fa'+s: .5})
    v('wr'+s, X*.215, .91, 0, .035, .035, **{'fa'+s: 1})
    v('hand'+s, X*.215, .84, 0, .04, .02, **{'fa'+s: 1})
    v('tip'+s, X*.215, .76, -.005, .03, .014, **{'fa'+s: 1})
    v('hip'+s, X*.095, .90, 0, .1, .106, **{'th'+s: 1})
    v('kn'+s, X*.095, .47, 0, .072, .074, **{'th'+s: .5, 'sh'+s: .5})
    v('an'+s, X*.095, .09, .01, .052, .054, **{'sh'+s: .4, 'ft'+s: .6})
    v('toe'+s, X*.095, .045, -.16, .058, .034, **{'ft'+s: 1})
    v('heel'+s, X*.095, .06, .065, .045, .045, **{'ft'+s: 1})
    E += [('sh','clav'+s),('clav'+s,'shd'+s),('shd'+s,'elb'+s),('elb'+s,'wr'+s),('wr'+s,'hand'+s),('hand'+s,'tip'+s),
          ('pel','hip'+s),('hip'+s,'kn'+s),('kn'+s,'an'+s),('an'+s,'toe'+s),('an'+s,'heel'+s)]
names = list(V)
me = bpy.data.meshes.new('body')
me.from_pydata([V[n][0] for n in names], [(names.index(a), names.index(b)) for a, b in E], [])
ob = bpy.data.objects.new('body', me); bpy.context.collection.objects.link(ob)
bpy.context.view_layer.objects.active = ob; ob.select_set(True)
for bn in BONE: ob.vertex_groups.new(name=bn)
for i, n in enumerate(names):
    for bn, w in W[n].items(): ob.vertex_groups[bn].add([i], w, 'REPLACE')
sk = ob.modifiers.new('s', 'SKIN'); sk.use_smooth_shade = True; sk.branch_smoothing = 0.6
me.skin_vertices[0].data[names.index('pel')].use_root = True
for i, n in enumerate(names): me.skin_vertices[0].data[i].radius = V[n][1]
ss = ob.modifiers.new('ss', 'SUBSURF'); ss.levels = 1; ss.render_levels = 1
ev = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
gname = [g.name for g in ob.vertex_groups]
P = []; N = []; SL = []; GR = []; WT = []; F = []
def norm(a):
    l = math.sqrt(sum(c*c for c in a)) or 1
    return tuple(c/l for c in a)
for vv in ev.vertices:
    p = tuple(vv.co); P.append(p); N.append(tuple(vv.normal))
    ws = sorted(((g.weight, BONE[gname[g.group]]) for g in vv.groups), reverse=True)[:2]
    if not ws: ws = [(1, 0)]
    if len(ws) == 1: ws.append((0, ws[0][1]))
    t = ws[0][0] + ws[1][0] or 1
    WT.append((ws[0][1], ws[1][1], ws[0][0] / t))
    b = ws[0][1]; x, y, z = p; ax = abs(x)
    s = 2
    if b in (5, 6): s = 6 if y > .915 else 0
    elif b in (3, 4): s = 2
    elif b == 2: s = 0
    elif b == 1: s = 0 if (y > 1.455 and ax < .09) else 2
    elif b == 0: s = 2 if y > .997 else (5 if y > .955 else 3)
    elif b in (7, 8): s = 3
    elif b in (9, 10): s = 7 if y > .125 else 4
    elif b in (11, 12): s = 4
    if b in (0, 7, 8, 9, 10, 11, 12) and y < .034: s = 5 if y < .03 else s
    if b == 1 and y < 1.0: s = 2
    SL.append(s); GR.append(0)
for p in ev.polygons:
    f = list(p.vertices)
    for k in range(1, len(f) - 1): F.append((f[0], f[k], f[k+1]))
nbody = len(P)
print('body verts', nbody)
# ---- accessories ----
def ell(c, r, slot, grp, bone, lon=10, lat=6, clip=None):
    base = len(P); cx, cy, cz = c; rx, ry, rz = r; idx = {}
    for i in range(lat + 1):
        th = math.pi * i / lat
        for j in range(lon):
            ph = 2 * math.pi * j / lon
            x, y, z = math.sin(th)*math.cos(ph), math.cos(th), math.sin(th)*math.sin(ph)
            P.append((cx + rx*x, cy + ry*y, cz + rz*z)); N.append(norm((x/rx, y/ry, z/rz)))
            SL.append(slot); GR.append(grp); WT.append((bone, bone, 1.0))
    for i in range(lat):
        for j in range(lon):
            a = base + i*lon + j; b = base + i*lon + (j+1) % lon; c2 = a + lon; d = b + lon
            for tri in ((a, c2, b), (b, c2, d)):
                if clip:
                    cen = [sum(P[k][m] for k in tri) / 3 for m in range(3)]
                    if clip(cen): continue
                if tri[0] != tri[1] and tri[1] != tri[2] and tri[0] != tri[2]: F.append(tri)
# face
ell((-.04, 1.727, -.094), (.014, .01, .01), 5, 0, 2, 6, 3); ell((.04, 1.727, -.094), (.014, .01, .01), 5, 0, 2, 6, 3)
ell((-.04, 1.758, -.09), (.024, .006, .012), 1, 0, 2, 6, 3); ell((.04, 1.758, -.09), (.024, .006, .012), 1, 0, 2, 6, 3)  # brows
ell((0, 1.69, -.108), (.016, .027, .022), 0, 0, 2, 8, 4)    # nose
ell((0, 1.652, -.098), (.028, .009, .012), 5, 0, 2, 6, 3)   # mouth line
ell((-.097, 1.71, .012), (.012, .03, .022), 0, 0, 2, 6, 4); ell((.097, 1.71, .012), (.012, .03, .022), 0, 0, 2, 6, 4)  # ears
# hair
fringe = lambda c: c[2] < -.03 and c[1] < 1.775
ell((0, 1.78, .02), (.112, .108, .128), 1, 1, 2, 12, 7, clip=lambda c: c[1] < 1.735 or fringe(c))
ell((0, 1.65, .07), (.106, .2, .088), 1, 2, 2, 10, 7, clip=lambda c: c[1] > 1.77)
# cap
ell((0, 1.785, .0), (.12, .1, .136), 2, 3, 2, 12, 6, clip=lambda c: c[1] < 1.745)
ell((0, 1.772, -.135), (.1, .009, .08), 5, 4, 2, 10, 3)
print('total verts', len(P), 'tris', len(F))
assert len(P) * 34 < 65536, 'too many vertices for MAXP=34 with 16 bit indices'
# ---- write ----
q = 8192
pos = b''.join(struct.pack('<hhh', *(int(round(c * q)) for c in p)) for p in P)
nrm = b''.join(struct.pack('<bbb', *(int(round(c * 127)) for c in n)) for n in N)
meta = b''.join(struct.pack('<BBBBB', SL[i], GR[i], WT[i][0], WT[i][1], int(round(WT[i][2] * 255))) for i in range(len(P)))
idx = b''.join(struct.pack('<H', i) for t in F for i in t)
b64 = lambda b: base64.b64encode(b).decode()
open(out, 'w').write('/* generated by tools/blender/human.py: do not edit */\nconst HUMDATA = ' + json.dumps({'n': len(P), 'ni': len(idx) // 2, 'q': q, 'pos': b64(pos), 'nrm': b64(nrm), 'meta': b64(meta), 'idx': b64(idx), 'jw': JW}) + ';\n')
if prev:
    cols = [{0:(214,170,136),1:(70,50,30),2:(200,48,44),3:(44,52,84),4:(30,30,34),5:(18,18,22),6:(214,170,136),7:(44,52,84)}[SL[t[0]]] for t in F]
    json.dump({'P': P, 'F': F, 'C': cols}, open(prev, 'w'))
