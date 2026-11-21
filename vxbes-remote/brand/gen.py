# Erzeugt alle VXBES-SVGs aus einer Geometrie, damit Logo, Mark und Icons identisch bleiben.
import os
B="/home/user/mindset-tiktok-bot/vxbes-remote"
BG="#07070a"; S1="#111118"; GH="#f7d98a"; G="#e8b64c"; GL="#a8791f"; C="#2ef2ff"; M="#ff2e88"

# Wortmarke: Buchstabenhoehe 100, Strichstaerke 18, Abstand 14
def letters():
    out=[]; x=0; gap=16
    V='<polygon points="0,0 20,0 40,60 60,0 80,0 50,100 30,100"/>'; out.append((V,80))
    X='<polygon points="0,0 21,0 80,100 59,100"/><polygon points="59,0 80,0 21,100 0,100"/>'; out.append((X,80))
    Bp=('<rect x="0" y="0" width="18" height="100"/>'
        '<path d="M18,9 H38 A20.5,20.5 0 0 1 38,50 H18 M18,50 H43 A20.5,20.5 0 0 1 43,91 H18" fill="none" stroke-width="18"/>')
    out.append((Bp,73))
    E='<rect x="0" y="0" width="18" height="100"/><rect x="0" y="0" width="62" height="18"/><rect x="0" y="41" width="54" height="18"/><rect x="0" y="82" width="62" height="18"/>'
    out.append((E,62))
    Sp='<path d="M66,9 H29.5 A20.5,20.5 0 0 0 29.5,50 H38.5 A20.5,20.5 0 0 1 38.5,91 H2" fill="none" stroke-width="18"/>'
    out.append((Sp,68))
    g=[]
    for s,w in out:
        g.append(f'<g transform="translate({x},0)">{s}</g>'); x+=w+gap
    return "".join(g), x-gap
word,ww=letters()

def goldgrad(id,x1,y1,x2,y2):
    return (f'<linearGradient id="{id}" gradientUnits="userSpaceOnUse" x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}">'
            f'<stop offset="0" stop-color="{GH}"/><stop offset=".45" stop-color="{G}"/><stop offset="1" stop-color="{GL}"/></linearGradient>')

def wordmark(id="w"):
    # Rimlight: Cyan-Kopie leicht nach links oben versetzt, darueber Gold.
    # Gold ueber Maske, damit der Verlauf ueber das ganze Wort laeuft statt je Buchstabe neu.
    return (f'<g fill="{C}" stroke="{C}" opacity=".55" transform="translate(-2.2,-2.2)" filter="url(#{id}glow)">{word}</g>'
            f'<rect x="-4" y="-4" width="{ww+8}" height="108" fill="url(#{id}g)" mask="url(#{id}m)"/>')
def wdefs(id="w"):
    return (goldgrad(id+"g",-ww*0.1,-60,ww*1.35,160)+
            f'<mask id="{id}m" maskUnits="userSpaceOnUse" x="-10" y="-10" width="{ww+20}" height="120"><g fill="#fff" stroke="#fff">{word}</g></mask>'+
            f'<filter id="{id}glow" x="-10%" y="-30%" width="120%" height="160%"><feGaussianBlur stdDeviation="1.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>')

pad=12
logo=(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{-pad} {-pad} {ww+2*pad} {100+2*pad}" width="{(ww+2*pad)*4}" height="{(100+2*pad)*4}">'
      f'<title>VXBES</title><defs>{wdefs()}</defs>{wordmark()}</svg>')

# Bildmarke 512er Raster: Gold-V, im Kerbpunkt ein Cyan-Sender, darueber Signalboegen
def mark(simple=False, glow=True):
    V='<polygon points="40,92 150,92 256,330 362,92 472,92 304,436 208,436"/>'
    cx,cy=256,262
    import math
    def arc(r,deg):
        a=math.radians(deg); x1=cx-r*math.sin(a); y=cy-r*math.cos(a); x2=cx+r*math.sin(a)
        return f'<path d="M{x1:.1f},{y:.1f} A{r},{r} 0 0 1 {x2:.1f},{y:.1f}" fill="none" stroke-width="{26 if simple else 20}" stroke-linecap="round"/>'
    arcs = "" if simple else arc(60,34)+arc(108,26)
    flt=' filter="url(#mglow)"' if glow else ''
    return (f'<g fill="url(#mg)">{V}</g>'
            f'<g{flt}><g stroke="{C}">{arcs}</g><circle cx="{cx}" cy="{cy-(4 if simple else 0)}" r="{22 if simple else 18}" fill="{C}"/></g>')
def mdefs():
    return (goldgrad("mg",40,92,472,436)+
            f'<linearGradient id="mn" gradientUnits="userSpaceOnUse" x1="140" y1="0" x2="372" y2="0"><stop offset="0" stop-color="{C}"/><stop offset=".5" stop-color="{C}"/><stop offset="1" stop-color="{M}"/></linearGradient>'
            '<filter id="mglow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>'
            f'<radialGradient id="bgr" cx="50%" cy="38%" r="70%"><stop offset="0" stop-color="#1a1a24"/><stop offset=".55" stop-color="{S1}"/><stop offset="1" stop-color="{BG}"/></radialGradient>')

def svg(body,defs,vb="0 0 512 512",size=512,title="VXBES Remote"):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}" width="{size}" height="{size}"><title>{title}</title><defs>{defs}</defs>{body}</svg>'

def icon(scale=1.0, rounded=True, simple=False, rim=True):
    # scale<1 schiebt das Motiv in die Safe-Zone (maskable)
    r=112 if rounded else 0
    bg=f'<rect width="512" height="512" rx="{r}" fill="url(#bgr)"/>'
    if rim and rounded: bg+=f'<rect x="6" y="6" width="500" height="500" rx="{r-6}" fill="none" stroke="url(#mg)" stroke-opacity=".35" stroke-width="4"/>'
    s=scale*0.82; off=256-256*s
    return bg+f'<g transform="translate({off:.1f},{off+8*s:.1f}) scale({s:.4f})">{mark(simple)}</g>'

files={
 f"{B}/brand/logo.svg": logo,
 f"{B}/brand/logo-mark.svg": svg(mark(),mdefs(),title="VXBES Bildmarke"),
 f"{B}/app/icons/favicon.svg": svg(icon(1.1,simple=True,rim=False),mdefs(),size=32),
 # Render-Vorlagen (nur fuer PNG)
 "/tmp/claude-0/-home-user-mindset-tiktok-bot/425527b9-489b-53dd-8407-858942a901fd/scratchpad/icon.svg": svg(icon(),mdefs()),
 "/tmp/claude-0/-home-user-mindset-tiktok-bot/425527b9-489b-53dd-8407-858942a901fd/scratchpad/icon-small.svg": svg(icon(1.1,simple=True,rim=False),mdefs()),
 "/tmp/claude-0/-home-user-mindset-tiktok-bot/425527b9-489b-53dd-8407-858942a901fd/scratchpad/icon-mask.svg": svg(icon(0.78,rounded=False),mdefs()),
 "/tmp/claude-0/-home-user-mindset-tiktok-bot/425527b9-489b-53dd-8407-858942a901fd/scratchpad/icon-apple.svg": svg(icon(0.95,rounded=False),mdefs()),
}
for p,c in files.items():
    os.makedirs(os.path.dirname(p),exist_ok=True); open(p,"w").write(c)
# OG-Bild als HTML
og=f'''<!doctype html><html><head><meta charset="utf-8"><style>
html,body{{margin:0;width:1200px;height:630px;background:{BG};overflow:hidden;font-family:Inter,sans-serif}}
.bg{{position:absolute;inset:0;background:radial-gradient(ellipse 60% 70% at 26% 50%,#1a1a24 0%,{S1} 45%,{BG} 100%)}}
.line{{position:absolute;left:0;right:0;bottom:0;height:4px;background:linear-gradient(90deg,{C},{M})}}
.mark{{position:absolute;left:90px;top:135px;width:360px;height:360px}}
.txt{{position:absolute;left:500px;top:190px}}
.logo{{width:560px;display:block}}
.sub{{color:{C};letter-spacing:.42em;font-weight:600;font-size:26px;margin:22px 0 0 4px;text-shadow:0 0 16px rgba(46,242,255,.5)}}
.claim{{color:#f4f1ea;font-weight:500;font-size:40px;margin-top:40px;line-height:1.2}}
</style></head><body><div class="bg"></div>
<div class="mark">{svg(mark(),mdefs(),size=360)}</div>
<div class="txt"><div class="logo">{logo.replace('<svg ','<svg style="width:560px;height:auto" ')}</div>
<div class="sub">REMOTE</div><div class="claim">Eine Fernbedienung.<br>Alles im Haus.</div></div>
<div class="line"></div></body></html>'''
open("/tmp/claude-0/-home-user-mindset-tiktok-bot/425527b9-489b-53dd-8407-858942a901fd/scratchpad/og.html","w").write(og)
print(ww)
