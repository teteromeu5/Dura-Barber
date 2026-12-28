"""Uso: python caras.py A salida.png [ancho] [muestras] [frente|perfil]"""
import sys, time, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from escena import *; import rober
v, out = sys.argv[1:3]; W = int(sys.argv[3]) if len(sys.argv) > 3 else 540; M = int(sys.argv[4]) if len(sys.argv) > 4 else 32
vista = sys.argv[5] if len(sys.argv) > 5 else 'frente'
t = time.time(); limpiar(); p = rober.params(v); pz, g, V = rober.cabeza(p); rober.busto(p, pz); print('modelo', time.time()-t)
mundo((.20,.24,.34), .35)
bpy.ops.mesh.primitive_plane_add(size=30, location=(0,5,0), rotation=(math.pi/2,0,0)); bpy.context.object.data.materials.append(simple('Fondo', (.10,.17,.20), .9))
luz('principal', (-3,-4.2,3.2), (0,0,0), 330, 2.2, (1,.86,.70)); luz('relleno', (4,-3.5,.2), (0,0,-.2), 75, 3, (.62,.78,1))
luz('contra', (2.6,3,2.6), (0,0,.2), 420, 1.4, (1,.72,.50)); luz('contra2', (-3,3,1.6), (0,0,0), 200, 1.4, (.5,.72,1)); luz('fondo', (0,2,-2), (0,5,.3), 160, 2, (.6,.9,.95))
pos = {'frente': (-1.6,-7.4,.35), 'perfil': (-6.5,-3.6,.3)}[vista]
camara(pos, (0,0,-.28), 75, 2.8); foto(out, W, int(W*1.25), M); print('total', time.time()-t)
