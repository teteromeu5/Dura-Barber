import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from formas import *
def limpiar():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    try: bpy.ops.preferences.addon_enable(module='cycles')
    except Exception: pass
def luz(nombre, pos, a, energia, tam, color=(1,1,1)):
    l = bpy.data.lights.new(nombre, 'AREA'); l.energy = energia; l.size = tam; l.color = color
    o = bpy.data.objects.new(nombre, l); bpy.context.collection.objects.link(o); o.location = pos
    o.rotation_euler = (Vector(a)-Vector(pos)).to_track_quat('-Z', 'Y').to_euler(); return o
def camara(pos, a, lente=70, f=None):
    c = bpy.data.cameras.new('Cam'); c.lens = lente; o = bpy.data.objects.new('Cam', c); bpy.context.collection.objects.link(o)
    o.location = pos; o.rotation_euler = (Vector(a)-Vector(pos)).to_track_quat('-Z', 'Y').to_euler(); bpy.context.scene.camera = o
    if f: c.dof.use_dof = True; c.dof.focus_distance = (Vector(a)-Vector(pos)).length-.6; c.dof.aperture_fstop = f
    return o
def mundo(c, f=1):
    w = bpy.data.worlds.new('M'); bpy.context.scene.world = w; w.use_nodes = True
    b = w.node_tree.nodes.get('Background') or w.node_tree.nodes.new('ShaderNodeBackground')
    b.inputs[0].default_value = (*c, 1); b.inputs[1].default_value = f
def foto(ruta, w, h, muestras, look='AgX - Medium High Contrast', exp=0):
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = muestras; s.cycles.use_denoising = True
    s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = .03; s.cycles.max_bounces = 6
    s.render.resolution_x, s.render.resolution_y = w, h; s.view_settings.view_transform = 'AgX'
    try: s.view_settings.look = look
    except Exception as e: print(e)
    s.view_settings.exposure = exp; s.render.filepath = ruta; bpy.ops.render.render(write_still=True)
