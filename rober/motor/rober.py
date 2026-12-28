"""Rober: cabeza y busto. Cada rasgo (granitos, ojeras, barba, pelo, ropa) va por separado."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from formas import *

BASE = dict(craneo=(.60,.66,.62), craneo_z=.40, papada=(.84,.72,.56), papada_z=-.30, moflete=.36, menton=.22,
            ojo_r=.265, ojo_x=.315, ojo_z=.20, ojo_y=-.53, nariz=(.235,.215,.205), nariz_z=-.09,
            oreja=1.0, boca_w=.40, boca_h=.125, boca_a=.13, boca_z=-.46, boca_dx=0.0, hueco=.022,
            parpado_i=.34, parpado_d=.44, ceja_i=(.55,.06), ceja_d=(.62,-.10), ceja_gr=1.0, mirada=(0,0),
            aplastado=1, semilla=1, granos=1, ojeras=1, barba=1, tono=(.82,.44,.29))

def contorno_boca(p, n=70):
    u = np.linspace(-1, 1, n); w, h, a = p['boca_w'], p['boca_h'], p['boca_a']
    s = np.sqrt(np.clip(1-np.abs(u)**2.6, 0, 1))
    zu = a*u**2 + .02*s; zl = a*u**2 - h*2*s*(1+.12*u)
    x = np.r_[u*w, u[::-1]*w]+p['boca_dx']; z = np.r_[zu, zl[::-1]]+p['boca_z']-.5*a
    return np.stack([x, z], 1)

def dist2d(poly, xs, zs):
    P = np.stack(np.meshgrid(xs, zs, indexing='ij'), -1).reshape(-1, 2).astype(np.float32)
    a = poly.astype(np.float32); b = np.roll(a, -1, 0); d = np.full(len(P), 9., np.float32); dentro = np.zeros(len(P), bool)
    for p, q in zip(a, b):
        e = q-p; L = e@e
        if L < 1e-12: continue
        t = np.clip(((P-p)@e)/L, 0, 1); d = np.minimum(d, np.linalg.norm(P-p-t[:, None]*e, axis=1))
        c = (p[1] > P[:, 1]) != (q[1] > P[:, 1])
        if abs(e[1]) > 1e-9: dentro ^= c & (P[:, 0] < e[0]*(P[:, 1]-p[1])/e[1]+p[0])
    return np.where(dentro, -d, d).reshape(len(xs), 1, len(zs))

# ---------- materiales ----------
def mat_piel(p):
    n = Nodos('Piel'); t = p['tono']
    c = n.mezcla(n.rampa(n.ruido(3.5), .35, .7), t, tuple(v*f for v, f in zip(t, (1.03,.90,.86))))
    c = n.mezcla(n.mate('MULTIPLY', n.atr('rubor'), .62), c, (.80,.20,.13))
    c = n.mezcla(n.mate('MULTIPLY', n.atr('ojeras'), .62), c, (.30,.12,.24))
    c = n.mezcla(n.mate('MULTIPLY', n.atr('barba'), .30), c, (.20,.13,.11))
    c = n.mezcla(n.mate('MULTIPLY', n.atr('labio'), .60), c, (.66,.20,.17))
    c = n.mezcla(n.atr('dentro'), c, (.16,.012,.015))
    n.pon(Base_Color=c, Roughness=.46, Subsurface_Weight=.85, Subsurface_Scale=.07, Coat_Weight=.10, Coat_Roughness=.35)
    n.b.inputs['Subsurface Radius'].default_value = (1, .35, .18)
    return n.relieve(n.ruido(60, 2), .10, .006).m

def mat_ojo(iris=(.62,.30,.05)):
    n = Nodos('Ojo'); s = n.n('SeparateXYZ'); n.l(n.n('TexCoord').outputs['Object'], s.inputs[0])
    x, y, z = s.outputs
    r = n.mate('SQRT', n.mate('ADD', n.mate('MULTIPLY', x, x), n.mate('MULTIPLY', z, z)))
    delante = n.mate('LESS_THAN', y, 0)
    ang = n.mate('ARCTAN2', x, z); cv = n.n('CombineXYZ'); n.l(n.mate('MULTIPLY', ang, 7), cv.inputs[0]); n.l(n.mate('MULTIPLY', r, 2), cv.inputs[1])
    ru = n.n('TexNoise'); ru.inputs['Scale'].default_value = 1.6; n.l(cv.outputs[0], ru.inputs['Vector'])
    ir = n.mezcla(n.rampa(ru.outputs[0], .3, .7), tuple(v*.62 for v in iris), tuple(min(1, v*1.35) for v in iris))
    ir = n.mezcla(n.rampa(z, .18, -.30), tuple(v*.35 for v in iris), ir)            # más luz por abajo
    ir = n.mezcla(n.rampa(r, .37, .455), ir, (.09,.03,.008))                        # anillo oscuro
    ir = n.mezcla(n.rampa(r, .215, .185), ir, (.003,.002,.002))                      # pupila
    bl = n.mezcla(n.mate('MULTIPLY', n.rampa(n.ruido(3), .45, .75), .25), (.86,.83,.79), (.82,.52,.45))
    c = n.mezcla(n.mate('MULTIPLY', n.rampa(r, .475, .445), delante), bl, ir)
    return n.pon(Base_Color=c, Roughness=.25, Coat_Weight=1.0, Coat_Roughness=.015, Subsurface_Weight=.15, Subsurface_Scale=.05).m

def mat_pelo(nombre='Pelo', c=(.050,.022,.011), grasa=.24):
    n = Nodos(nombre); i = n.n('HairInfo') if hasattr(bpy.types, 'ShaderNodeHairInfo') else n.n('ParticleInfo')
    col = n.mezcla(i.outputs['Random'], tuple(v*.6 for v in c), tuple(v*1.7 for v in c))
    return n.pon(Base_Color=col, Roughness=grasa, Specular_IOR_Level=.7).m

def mat_camiseta(limpia=False):
    n = Nodos('Camiseta')
    c = n.mezcla(n.rampa(n.ruido(1.6, 5), .35, .7), (.80,.76,.62), (.66,.57,.34))
    c = n.mezcla(n.mate('MULTIPLY', n.atr('sudor'), .55), c, (.55,.42,.16))
    borde = n.mate('ADD', n.atr('tomate'), n.mate('MULTIPLY', n.mate('SUBTRACT', n.ruido(7, 4), .5), .9))
    c = n.mezcla(n.rampa(borde, .42, .52), c, n.mezcla(n.rampa(n.ruido(9), .4, .6), (.58,.045,.012), (.36,.02,.008)))
    n.pon(Base_Color=c, Roughness=.88, Sheen_Weight=.25)
    return n.relieve(n.ruido(140, 2), .25, .004).m

# ---------- pelo ----------
def mechones(g, V, raices, dirf, largo, k=14, nclump=150, por=130, sep=.055, radio=.0042, rng=None, lift=.5, grav=.6, enrosca=.0, afil=.8):
    """Mechones que salen de la cabeza, se apelmazan en la punta y nunca atraviesan la piel."""
    idx = rng.choice(len(raices), nclump, replace=nclump > len(raices)); G0 = raices[idx]
    N = gradiente(g, V, G0); D = dirf(G0, N); L = largo(G0)*rng.uniform(.75, 1.2, nclump)
    pts = [G0]; P = G0.copy(); d = D+N*lift; d /= np.linalg.norm(d, axis=1, keepdims=True)
    cur = rng.normal(0, 1, (nclump, 3))*enrosca
    for j in range(k-1):
        P = P+d*(L/(k-1))[:, None]
        s = muestrear(g, V, P); n2 = gradiente(g, V, P); falta = np.maximum(.028-s, 0); P = P+n2*falta[:, None]
        pts.append(P.copy()); d = d+cur/(k-1)+np.array([0, 0, -grav])*(1.0/(k-1))
        d = d-n2*np.minimum((d*n2).sum(1), 0)[:, None]*(s < .05)[:, None]
        d /= np.linalg.norm(d, axis=1, keepdims=True)
    G = np.stack(pts, 1)
    ran = rng.normal(0, 1, (nclump, por, 3)); ran *= (rng.uniform(0, 1, (nclump, por, 1))**.4)/np.linalg.norm(ran, axis=2, keepdims=True)
    t = np.linspace(0, 1, k); env = (1-t**1.6*afil)
    S = G[:, None]+ran[:, :, None]*sep*env[None, None, :, None]
    S = S.reshape(-1, k, 3)
    q = S.reshape(-1, 3); s = muestrear(g, V, q); q = q+gradiente(g, V, q)*np.maximum(.006-s, 0)[:, None]
    S = q.reshape(-1, k, 3); S[:, 0] -= gradiente(g, V, S[:, 0])*.02
    corte = rng.uniform(.86, 1, (len(S), 1, 1)); S = S[:, :1]+(S-S[:, :1])*corte
    return S, radio*(1-.75*t**2)[None, :]

# ---------- cabeza ----------
def cabeza(p, paso=.0125, col=None):
    g = Malla3D((-1.32,-1.22,-1.5), (1.32,.95,1.2), paso); rng = np.random.default_rng(p['semilla'])
    V = elip(g, (0,.08,p['craneo_z']), p['craneo'])
    V = smin(V, elip(g, (0,.02,p['papada_z']), p['papada']), .42)
    for s in (-1, 1):
        V = smin(V, elip(g, (s*.45,-.36,p['papada_z']+.05), (p['moflete']*1.02, p['moflete']*.88, p['moflete']*.86)), .16)
    V = smin(V, elip(g, (0,-.55,-.73), (p['menton']*1.25, p['menton']*.8, p['menton']*.72)), .16)
    V = smin(V, caps(g, (0,.12,-.6), (0,.18,-1.6), .34, .36), .16)
    ex, ey, ez, er = p['ojo_x'], p['ojo_y'], p['ojo_z'], p['ojo_r']
    for s in (-1, 1):                                                   # cuencas y bolsas
        V = smin(V, elip(g, (s*ex, ey+.07, ez+er*.75), (er*1.05,.17,.12)), .12)
        V = smax(V, -elip(g, (s*ex, ey-.03, ez), (er*1.05, er*1.1, er*1.05)), .07)
        V = smin(V, elip(g, (s*ex*1.02, ey-.10, ez-er*1.12), (er*.80,.10,.062), rot(0, s*-.12)), .05)
    ref = V                                                              # cara sin boca ni nariz
    c2 = contorno_boca(p); d2 = dist2d(c2, g.ejes[0], g.ejes[2]); frente = g.Y < -.2
    d2 = np.where(frente, d2, 1.)
    V = smin(V, np.sqrt(d2**2+(V*.9)**2)-.036, .05)
    hueco = smax(np.maximum(d2, -(ref+.42)), g.Y+.25, .05)
    V = smax(V, -hueco, .025)
    for s in (-1, 1):                                                   # hoyuelos en las comisuras
        i = len(c2)//2-1 if s > 0 else 0; q = c2[i]
        yb = -.80
        V = smax(V, -elip(g, (q[0]+s*.055, yb+.06, q[1]+.015), (.022,.12,.07), rot(0, s*.3)), .06)
    nz, nr = p['nariz_z'], p['nariz']; ny = -.86
    N = elip(g, (0, ny, nz), nr)
    N = smin(N, caps(g, (0,-.60,ez+.12), (0, ny+.02, nz+.03), .075, .13), .11)
    for s in (-1, 1): N = smin(N, elip(g, (s*nr[0]*.80, ny+.09, nz-.055), (.105,.11,.092)), .05)
    V = smin(V, N, .07)
    for s in (-1, 1): V = smax(V, -elip(g, (s*nr[0]*.50, ny-.01, nz-nr[2]*.98), (.050,.070,.055), rot(0, s*.35)), .03)
    o = p['oreja']
    for s in (-1, 1):                                                   # orejas de soplillo
        R = rot(.12, s*.16, s*-.62); c = np.array((s*(.80+.13*o), .13, .06))
        E = elip(g, c, (.27*o,.075,.32*o), R)
        E = smin(E, elip(g, c+np.array((s*-.03,-.01,-.24*o)), (.12*o,.07,.12*o), R), .06)
        E = smax(E, -elip(g, c+R@np.array((-s*.01,-.085,.025)), (.195*o,.075,.235*o), R), .035)
        E = smin(E, elip(g, c+R@np.array((-s*.03,-.022,-.01)), (.055*o,.05,.15*o), R@rot(0, s*.3)), .05)
        V = smin(V, E, .07)
        V = smax(V, -elip(g, c+R@np.array((-s*.12*o,-.06,-.02)), (.05,.06,.07), R), .04)
    ob, P = a_malla('Rober_cabeza', g, V, mat_piel(p), 2, col)
    # zonas de color
    gau = lambda c, r: np.exp(-(((P-np.array(c))/np.array(r))**2).sum(1))
    rub = 1.0*gau((0, ny, nz), (.24,.22,.2))+.55*gau((-.5,-.62,-.2), (.26,.3,.2))+.55*gau((.5,-.62,-.2), (.26,.3,.2))
    rub += .75*np.clip((np.abs(P[:, 0])-.86)/.2, 0, 1)
    atributo(ob, 'rubor', np.clip(rub, 0, 1))
    oj = sum(gau((s*ex, ey-.12, ez-er*1.05), (er*1.05,.25,.105)) for s in (-1, 1)); oj += .5*sum(gau((s*.12,-.6,ez), (.07,.2,.14)) for s in (-1, 1))
    atributo(ob, 'ojeras', np.clip(oj, 0, 1)*p['ojeras'])
    ref = np.broadcast_to(ref, [len(e) for e in g.ejes]); D2 = np.broadcast_to(d2, ref.shape)
    pr, pd = muestrear(g, ref, P), muestrear(g, D2, P)
    atributo(ob, 'dentro', np.clip((-pr-.05)/.05, 0, 1)*(pd < .03)*(P[:, 1] < -.2))
    atributo(ob, 'labio', np.exp(-(np.maximum(pd-.004, 0)/.028)**2)*(P[:, 1] < -.3))
    x, y, z = P.T
    bz = np.clip((-.22-z)/.16, 0, 1)*np.clip((.35-y)/.2, 0, 1)*np.clip((z+.98)/.12, 0, 1)*(pd > .05)
    bz *= np.clip(1-gau((-.45,-.7,-.2), (.3,.4,.17))-gau((.45,-.7,-.2), (.3,.4,.17)), 0, 1)
    fase = p['semilla']; parche = np.sin(x*6.3+fase)+np.sin(z*8.1+2*fase)+np.sin((x+z+y)*7+fase*.7)
    zona_b = bz*np.clip(parche*.6+.45, 0, 1); atributo(ob, 'barba', np.clip(zona_b, 0, 1)*p['barba'])
    V = np.asarray(V, np.float32); piezas = [ob]
    piel = ob.data.materials[0]
    # ojos y párpados (giran para parpadear)
    for s, cie in ((-1, p['parpado_i']), (1, p['parpado_d'])):
        e = bola(f'Rober_ojo_{"DI"[s>0]}', (s*ex, ey, ez), er, mat_ojo(), 64)
        e.rotation_euler = (p['mirada'][1], 0, p['mirada'][0]-s*.05); piezas.append(e)
        gp = Malla3D((-.40,)*3, (.40,)*3, .008); r = np.sqrt(gp.X**2+gp.Y**2+gp.Z**2)
        casc = np.abs(r-(er+.024))-.022
        for nom, ang, sg in (('sup', math.radians(62-100*cie), 1), ('inf', math.radians(-46+8*cie), -1)):
            inc = s*(.10 if sg > 0 else -.05)
            pl = sg*((-math.cos(ang)*(gp.Z)) - math.sin(ang)*gp.Y + inc*gp.X)
            L = smax(smax(casc, pl, .022), gp.Y-.05, .02)
            lo, LP = a_malla(f'Rober_parpado_{nom}_{"DI"[s>0]}', gp, L, piel, 2, col); lo.location = (s*ex, ey, ez)
            for a in ('dentro', 'labio', 'barba'): atributo(lo, a, np.zeros(len(LP)))
            atributo(lo, 'rubor', np.full(len(LP), .22)); atributo(lo, 'ojeras', np.full(len(LP), .50 if sg < 0 else .16)*p['ojeras']); piezas.append(lo)
    # dientes separados y lengua
    md = simple('Dientes', (.86,.80,.62), .22, Subsurface_Weight=.3, Subsurface_Scale=.03, Coat_Weight=.6)
    gd = Malla3D((-.6,-1.0,-1.0), (.6,-.2,-.1), .0085); D = np.float32(9); hu = p['hueco']
    xs = [(hu+.078, .076, .105), (hu+.078*2+hu*.9+.064, .062, .085), (hu+.078*2+.064*2+hu*1.7+.055, .053, .075)]
    for s in (-1, 1):
        for cx, an, al in xs:
            if cx > p['boca_w']*.92: continue
            u = cx/p['boca_w']; zt = p['boca_z']-.5*p['boca_a']+p['boca_a']*u*u+.085
            yt = -.725+.50*cx*cx
            D = np.minimum(D, caja(gd, (s*cx+p['boca_dx'], yt, zt-al*.72), (an,.045,al), .035, rot(.06, s*-.04+.03*(s > 0), s*cx*.9)))
    ob2, _ = a_malla('Rober_dientes', gd, D, md, 1, col); piezas.append(ob2)
    ml = simple('Lengua', (.62,.16,.15), .3, Subsurface_Weight=.5, Subsurface_Scale=.05)
    T = elip(gd, (p['boca_dx'],-.47,p['boca_z']-p['boca_h']*2.0+.0), (p['boca_w']*.55,.20,.085)); T = smax(T, -elip(gd, (p['boca_dx'],-.62,p['boca_z']-p['boca_h']*2+.09), (.02,.25,.05)), .05)
    piezas.append(a_malla('Rober_lengua', gd, T, ml, 1, col)[0])
    # granitos, sueltos
    if p['granos']:
        mg = Nodos('Granito'); sp = mg.n('SeparateXYZ'); mg.l(mg.n('TexCoord').outputs['Object'], sp.inputs[0])
        rr = mg.mate('SQRT', mg.mate('ADD', mg.mate('MULTIPLY', sp.outputs[0], sp.outputs[0]), mg.mate('MULTIPLY', sp.outputs[1], sp.outputs[1])))
        mg.pon(Base_Color=mg.mezcla(mg.rampa(rr, .30, .42), (.90,.80,.48), mg.mezcla(mg.rampa(rr, .5, 1.), (.72,.09,.06), (.80,.32,.22))), Roughness=.28, Subsurface_Weight=.5, Subsurface_Scale=.03)
        for k, (gx, gz, gr) in enumerate([(.075, nz+.085, .044), (-.52,-.10,.036), (-.40,-.27,.030), (.60,-.20,.038), (.10,.60,.036), (-.20,.68,.028), (.20,-.80,.032)]):
            q = np.array([[gx,-1.15,gz]])
            for _ in range(200):
                q[:, 1] += np.maximum(muestrear(g, V, q)*.7, .0004)
                if muestrear(g, V, q)[0] < .002: break
            n = Vector(gradiente(g, V, q, .03)[0])
            piezas.append(bola(f'Rober_granito_{k}', q[0]-np.array(n)*gr*.12, (gr, gr, gr*.62), mg.m, 32, n.to_track_quat('Z', 'Y').to_euler()))
    pelo(p, g, V, P, zona_b, rng, piezas)
    return piezas, g, V

def pelo(p, g, V, P, zona_b, rng, piezas):
    m = mat_pelo(); x, y, z = P.T; cz = p['craneo_z']
    N = gradiente(g, V, P)
    linea = cz+.36-.10*np.cos(x*5)+.0*y
    linea = np.where(y > -.30, cz+.36-(y+.30)*1.55, linea); linea = np.maximum(linea, -.42)
    cuero = (z > linea) & (np.abs(x) < .80) & (np.linalg.norm((P-np.array((0,.08,cz)))/np.array(p['craneo']), axis=1) < 1.35)
    # patillas fuera de las orejas
    cuero &= ~((np.abs(x) > .66) & (z < .36) & (y < .34))
    R = P[cuero]; ap = p['aplastado']
    def flujo(q, n):
        lado = np.sign(q[:, 0]*ap); d = np.zeros_like(q)
        d[:, 0] = ap*np.where(lado > 0, .85, .65); d[:, 1] = np.where(q[:, 1] < -.1, -.55, .35); d[:, 2] = np.where(np.abs(q[:, 0]) > .42, -1.0, .1)
        d += rng.normal(0, .30, q.shape); d -= n*(d*n).sum(1)[:, None]; return d
    lar = lambda q: np.where(q[:, 1] < -.15, .27, .46)
    S, r = mechones(g, V, R, flujo, lar, nclump=520, por=85, sep=.060, rng=rng, lift=.18, grav=.5, enrosca=.4)
    piezas.append(pelos('Rober_pelo_base', S, r, m))
    # mechones sueltos del lado que no está aplastado
    lib = R[(R[:, 0]*ap < .10) & (R[:, 2] > cz+.25) & (R[:, 1] > -.25)]
    def fl2(q, n):
        d = n*.9+rng.normal(0, .45, q.shape); d[:, 0] -= ap*.55; d[:, 1] -= .15; return d
    S, r = mechones(g, V, lib, fl2, lambda q: np.full(len(q), .40), nclump=34, por=95, sep=.045, rng=rng, lift=.7, grav=1.1, enrosca=.9, afil=.95)
    piezas.append(pelos('Rober_pelo_suelto', S, r, m))
    # el remolino: su marca
    top = np.array([0.02*ap,.16,cz+p['craneo'][2]*.98]); cer = R[np.linalg.norm(R-top, axis=1) < .15]; k = 22; t = np.linspace(0, 1, k)
    S = []
    for j in range(9):
        b = cer[rng.integers(len(cer))]; al = rng.uniform(.54, .64) if j < 6 else rng.uniform(.30, .40); tz = rng.uniform(-.10, .10)
        ej = np.stack([b[0]*(1-t)+top[0]*t+ap*(.26*np.sin(t*3.6)*t**.6+tz*t*.5), b[1]+(top[1]-b[1])*t-.10*t**2+.05*tz*t, b[2]-.03+al*(t-.20*t**3)], 1)
        ran = rng.normal(0, 1, (330, 3)); ran *= rng.uniform(0, 1, (330, 1))**.45/np.linalg.norm(ran, axis=1, keepdims=True)
        S.append(ej[None]+ran[:, None]*(.085*(1-t**1.3*.96))[None, :, None])
    piezas.append(pelos('Rober_remolino', np.concatenate(S), .0044*(1-.7*t**2)[None], m))
    # cejas gruesas y móviles
    mc = mat_pelo('Ceja', (.040,.018,.009), .4)
    for s, (alt, inc) in ((-1, p['ceja_i']), (1, p['ceja_d'])):
        n = int(2600*p['ceja_gr']); u = rng.uniform(-1, 1, n); v = rng.uniform(-1, 1, n)*np.sqrt(1-np.abs(u)**3)
        gro = .062*p['ceja_gr']*(1-.35*(u+.2)**2*(u > -.2))
        def pega(xx, zz, h):
            q = np.stack([xx, np.full_like(xx, -1.1), zz], 1)
            for _ in range(45): q[:, 1] += np.clip(muestrear(g, V, q)-h, -.02, .1)*.75
            return q
        X = s*(p['ojo_x']+.01+u*.235); Zb = alt+inc*u-.075*u*u+v*gro
        kk = 7; pts = []
        for j in range(kk):
            tt = j/(kk-1); pts.append(pega(X+s*tt*.105, Zb+tt*(.05*(.4-u)-v*gro*.5), .004+.042*np.sin(tt*2.4+.3)*(1-.5*v*v)))
        piezas.append(pelos(f'Rober_ceja_{"DI"[s>0]}', np.stack(pts, 1), .0046*(1-.6*np.linspace(0, 1, kk)**2)[None], mc))
    # barba a parches
    if p['barba']:
        w = zona_b/zona_b.sum(); i = rng.choice(len(P), 2200, p=w); q = P[i]+rng.normal(0, .006, (len(i), 3)); n = gradiente(g, V, q); q -= n*muestrear(g, V, q)[:, None]
        d = n*.7+np.array([0,-.1,-.8])+rng.normal(0, .35, n.shape); d /= np.linalg.norm(d, axis=1, keepdims=True); L = rng.uniform(.012, .036, (len(q), 1))
        S = np.stack([q-n*.004, q+d*L*.5+n*.006, q+d*L], 1)
        piezas.append(pelos('Rober_barba', S, np.array([.0028,.0024,.0010])[None], mat_pelo('Barba', (.060,.028,.015), .5)))

def busto(p, piezas):
    """Hombros caídos con la camiseta amarillenta, dada de sí, con tomate y agujero."""
    g = Malla3D((-1.35,-.95,-2.45), (1.35,1.0,-.80), .0145)
    C = elip(g, (0,.12,-2.35), (.86,.62,1.08))
    for s in (-1, 1): C = smin(C, caps(g, (s*.45,.14,-1.55), (s*.98,.12,-2.5), .25, .24), .25)
    C = smin(C, caps(g, (0,.18,-1.1), (0,.16,-1.7), .35, .42), .2)
    piel = piezas[0].data.materials[0]
    cu, CP = a_malla('Rober_torso', g, C, piel, 2)
    for a in ('dentro', 'labio', 'barba', 'ojeras', 'rubor'): atributo(cu, a, np.zeros(len(CP)))
    X, Y, Z = g.X, g.Y, g.Z
    arr = .016*np.sin(9*X+5*Z+2*np.sin(4*Z+3*Y))+.013*np.sin(13*Z-7*np.abs(X)+1.5*np.sin(5*X))
    T = np.abs(C-.055-arr*np.clip((-1.45-Z)*3, 0.15, 1))-.020
    cuello = elip(g, (.05,-.10,-1.20), (.50,.62,.36), rot(.42, .10))
    T = smax(T, -cuello, .02)
    anillo = np.sqrt(cuello**2+(C-.062)**2)-.040
    T = smin(T, np.where(Z > -1.9, anillo, 9), .012)
    ag = elip(g, (-.70,-.12,-1.55), (.105,.28,.085), rot(0, .5)); T = smax(T, -ag, .012)
    ca, KP = a_malla('Rober_camiseta', g, T, mat_camiseta(), 2)
    atributo(ca, 'tomate', np.exp(-(((KP-np.array((.28,-.55,-1.86)))/np.array((.17,.4,.14)))**2).sum(1)))
    atributo(ca, 'sudor', np.exp(-(cuello_v(KP)/.12)**2)); piezas += [cu, ca]

def cuello_v(P):
    q = P-np.array((.05,-.10,-1.20)); return np.abs(np.linalg.norm(q/np.array((.50,.62,.36)), axis=1)-1)*.4

VARIANTES = {
 'A': dict(),
 'B': dict(craneo=(.52,.60,.66), craneo_z=.46, papada=(.76,.68,.60), papada_z=-.34, moflete=.33, ojo_r=.305, ojo_x=.35, ojo_z=.22, ojo_y=-.47,
           nariz=(.18,.20,.21), nariz_z=-.13, oreja=1.22, boca_w=.27, boca_h=.13, boca_a=.05, boca_z=-.52, boca_dx=.03, hueco=.034,
           parpado_i=.30, parpado_d=.46, ceja_i=(.66,.00), ceja_d=(.60,-.13), ceja_gr=.85, aplastado=-1, semilla=5, menton=.19),
 'C': dict(craneo=(.62,.66,.54), craneo_z=.34, papada=(.93,.74,.54), papada_z=-.27, moflete=.41, ojo_r=.245, ojo_x=.32, ojo_z=.17, ojo_y=-.56,
           nariz=(.265,.22,.20), nariz_z=-.10, oreja=.92, boca_w=.47, boca_h=.12, boca_a=.17, boca_z=-.44, boca_dx=.04, hueco=.018,
           parpado_i=.60, parpado_d=.44, ceja_i=(.40,.02), ceja_d=(.55,.07), ceja_gr=1.3, semilla=9, menton=.26),
}
def params(v): return {**BASE, **VARIANTES[v]}
