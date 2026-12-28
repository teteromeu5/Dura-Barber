"""Herramientas de modelado: volúmenes que se funden entre sí y se convierten en malla."""
import bpy, numpy as np, math
import os, sys
def _vdb():
    d = os.path.join(bpy.utils.resource_path('LOCAL'), 'python/lib/python3.13/site-packages')
    if os.path.isdir(d): sys.path.append(d)
_vdb()
import openvdb
from mathutils import Vector

def smin(a, b, k):
    h = np.clip(0.5 + 0.5*(b-a)/k, 0, 1)
    return b*(1-h) + a*h - k*h*(1-h)
def smax(a, b, k): return -smin(-a, -b, k)

class Malla3D:
    """Rejilla de puntos donde se define el volumen."""
    def __init__(s, lo, hi, paso):
        s.lo, s.paso = np.array(lo, float), paso
        s.ejes = [np.arange(l, h, paso, dtype=np.float32) for l, h in zip(lo, hi)]
        s.X, s.Y, s.Z = np.meshgrid(*s.ejes, indexing='ij', sparse=True)

def rot(rx=0, ry=0, rz=0):
    cx, sx, cy, sy, cz, sz = math.cos(rx), math.sin(rx), math.cos(ry), math.sin(ry), math.cos(rz), math.sin(rz)
    return (np.array([[cz,-sz,0],[sz,cz,0],[0,0,1]]) @ np.array([[cy,0,sy],[0,1,0],[-sy,0,cy]])
            @ np.array([[1,0,0],[0,cx,-sx],[0,sx,cx]]))

def local(g, c, R=None):
    x, y, z = g.X-c[0], g.Y-c[1], g.Z-c[2]
    if R is None: return x, y, z
    return tuple(R[0, i]*x + R[1, i]*y + R[2, i]*z for i in range(3))

def elip(g, c, r, R=None):
    x, y, z = local(g, c, R)
    k0 = np.sqrt((x/r[0])**2 + (y/r[1])**2 + (z/r[2])**2)
    k1 = np.sqrt((x/r[0]**2)**2 + (y/r[1]**2)**2 + (z/r[2]**2)**2)
    return k0*(k0-1)/np.maximum(k1, 1e-6)

def caps(g, a, b, r1, r2=None):
    r2 = r1 if r2 is None else r2
    a, b = np.array(a, float), np.array(b, float); d = b-a
    t = np.clip(((g.X-a[0])*d[0]+(g.Y-a[1])*d[1]+(g.Z-a[2])*d[2])/(d@d), 0, 1)
    return np.sqrt((g.X-a[0]-t*d[0])**2+(g.Y-a[1]-t*d[1])**2+(g.Z-a[2]-t*d[2])**2) - (r1+(r2-r1)*t)

def caja(g, c, h, r, R=None):
    x, y, z = local(g, c, R)
    q = [np.abs(v)-(e-r) for v, e in zip((x, y, z), h)]
    return (np.sqrt(sum(np.maximum(v, 0)**2 for v in q))
            + np.minimum(np.maximum(np.maximum(q[0], q[1]), q[2]), 0) - r)

def muestrear(g, V, P):
    """Valor del volumen V en los puntos P (interpolado)."""
    q = (np.asarray(P)-g.lo)/g.paso
    q = np.clip(q, 0, np.array(V.shape)-1.001)
    i = q.astype(int); f = q-i; out = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                w = np.abs(1-a-f[:, 0])*np.abs(1-b-f[:, 1])*np.abs(1-c-f[:, 2])
                out = out + w*V[i[:, 0]+a, i[:, 1]+b, i[:, 2]+c]
    return out
def gradiente(g, V, P, e=None):
    e = e or g.paso
    G = np.stack([muestrear(g, V, P+d)-muestrear(g, V, P-d) for d in np.eye(3)*e], 1)
    return G/np.maximum(np.linalg.norm(G, axis=1, keepdims=True), 1e-9)

def a_malla(nombre, g, V, mats, suave=2, col=None):
    V = np.ascontiguousarray(np.broadcast_to(V, tuple(len(e) for e in g.ejes)), dtype=np.float32)
    gr = openvdb.FloatGrid(float(4*g.paso)); gr.copyFromArray(np.clip(V, -4*g.paso, 4*g.paso))
    P, T, Q = gr.convertToPolygons(0.0, 0.0)
    P = P*g.paso + g.lo
    me = bpy.data.meshes.new(nombre)
    me.from_pydata(P.tolist(), [], [t[::-1] for t in T.tolist()]+[q[::-1] for q in Q.tolist()])
    me.polygons.foreach_set('use_smooth', [True]*len(me.polygons)); me.update()
    ob = bpy.data.objects.new(nombre, me); (col or bpy.context.collection).objects.link(ob)
    for m in (mats if isinstance(mats, (list, tuple)) else [mats]): me.materials.append(m)
    if suave:
        mo = ob.modifiers.new('suave', 'SMOOTH'); mo.factor = .5; mo.iterations = suave
    return ob, P

def atributo(ob, nombre, vals):
    a = ob.data.attributes.new(nombre, 'FLOAT', 'POINT'); a.data.foreach_set('value', np.asarray(vals, np.float32))

def pelos(nombre, S, radios, mat, col=None):
    """S: (n, puntos, 3)."""
    n, k, _ = S.shape
    cu = bpy.data.hair_curves.new(nombre); cu.add_curves([k]*n)
    cu.attributes['position'].data.foreach_set('vector', S.astype(np.float32).ravel())
    a = cu.attributes.get('radius') or cu.attributes.new('radius', 'FLOAT', 'POINT')
    a.data.foreach_set('value', np.broadcast_to(radios, (n, k)).astype(np.float32).ravel())
    cu.materials.append(mat)
    ob = bpy.data.objects.new(nombre, cu); (col or bpy.context.collection).objects.link(ob)
    return ob

def bola(nombre, pos, esc, mat, seg=48, giro=(0,0,0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg*3//4, radius=1, location=pos)
    o = bpy.context.object; o.name = nombre; o.scale = esc if hasattr(esc, '__len__') else (esc,)*3; o.rotation_euler = giro
    bpy.ops.object.shade_smooth(); o.data.materials.append(mat); return o

# ---------- materiales ----------
class Nodos:
    def __init__(s, nombre):
        s.m = bpy.data.materials.new(nombre); s.m.use_nodes = True
        s.t = s.m.node_tree; s.b = s.t.nodes['Principled BSDF']
    def n(s, tipo, **kw):
        x = s.t.nodes.new('ShaderNode'+tipo)
        for k, v in kw.items(): setattr(x, k, v)
        return x
    def l(s, a, b): s.t.links.new(a, b)
    def pon(s, **kw):
        for k, v in kw.items():
            i = s.b.inputs[k.replace('_', ' ')]
            if hasattr(v, 'is_output'): s.l(v, i)
            else: i.default_value = (*v, 1) if isinstance(v, tuple) and len(v) == 3 and i.type == 'RGBA' else v
        return s
    def atr(s, nombre): return s.n('Attribute', attribute_name=nombre).outputs['Fac']
    def mezcla(s, f, a, b, modo='MIX'):
        x = s.n('Mix', data_type='RGBA', blend_type=modo)
        for i, v in ((0, f), (6, a), (7, b)):
            if hasattr(v, 'is_output'): s.l(v, x.inputs[i])
            else: x.inputs[i].default_value = (*v, 1) if isinstance(v, tuple) else v
        return x.outputs[2]
    def mate(s, op, a, b=0.0, c=0.0, clamp=False):
        x = s.n('Math', operation=op, use_clamp=clamp)
        for i, v in enumerate((a, b, c)):
            if hasattr(v, 'is_output'): s.l(v, x.inputs[i])
            else: x.inputs[i].default_value = v
        return x.outputs[0]
    def ruido(s, esc, det=3, coord='Object', rug=.5):
        x = s.n('TexNoise'); x.inputs['Scale'].default_value = esc
        x.inputs['Detail'].default_value = det; x.inputs['Roughness'].default_value = rug
        s.l(s.n('TexCoord').outputs[coord], x.inputs['Vector']); return x.outputs['Fac']
    def rampa(s, f, a, b):
        if a > b: return s.mate('SUBTRACT', 1.0, s.rampa(f, b, a))
        x = s.n('MapRange', interpolation_type='SMOOTHSTEP'); s.l(f, x.inputs[0])
        x.inputs[1].default_value = a; x.inputs[2].default_value = b; return x.outputs[0]
    def relieve(s, h, fuerza=.2, dist=.02):
        x = s.n('Bump'); x.inputs['Strength'].default_value = fuerza; x.inputs['Distance'].default_value = dist
        s.l(h, x.inputs['Height']); s.l(x.outputs[0], s.b.inputs['Normal']); return s

def simple(nombre, color, rug=.5, **kw):
    n = Nodos(nombre); n.pon(Base_Color=color, Roughness=rug, **kw); return n.m
