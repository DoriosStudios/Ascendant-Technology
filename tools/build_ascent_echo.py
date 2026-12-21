"""Rebuild Vórago's Bedrock rig, hand-keyed poses and pixel material atlas (Pillow)."""
from pathlib import Path
import json
import math
import random
from PIL import Image

RP = Path(__file__).resolve().parents[1] / 'RP'
rng = random.Random(813)
atlas = Image.new('RGBA', (128, 128))
materials = {}
bones = []


def write(path, obj):
    text = json.dumps(obj, indent=2)
    if path.endswith('.geo.json'):
        # Keep each generated cube on one line for review in source control.
        for node in obj['minecraft:geometry'][0]['bones']:
            for cube in node['cubes']:
                expanded = json.dumps(cube, indent=2).replace('\n', '\n' + ' ' * 12)
                text = text.replace(expanded, json.dumps(cube), 1)
    (RP / path).write_text(text + '\n')


# Per-face tiles allow the basalt, bone and luminous veins to share an atlas.
for index, (name, base, light) in enumerate([
    ('rock', '201c32', '49364f'), ('iron', '363249', '77607b'),
    ('bone', 'a98178', 'f6deba'), ('gold', '986037', 'f8bc5b'),
    ('void', '0e091b', '221729'), ('flesh', '561e41', 'b43a54'),
    ('ember', 'fd3f22', 'ff9970'), ('sun', 'ffb035', 'fff6b8'),
    ('jade', '28abae', 'aaffef'), ('ruby', '941442', 'ff4261'),
    ('brick', '242338', '594861'), ('gilt', '704332', 'bd8751')
]):
    u, v = index % 4 * 32, index // 4 * 32
    materials[name] = [u, v]
    for y in range(32):
        for x in range(32):
            a = rng.random() * .24 + .14 * math.sin(x // 3 + (y // 5) * 4) + .16
            if x == 0 or y == 0 or (name == 'bone' and x % 9 == 2):
                a += .46
            if y == 31 or x == 31:
                a -= .26
            if name == 'brick' and (y % 8 == 0 or (x + (y // 8 % 2) * 8) % 16 == 0):
                a = -.47
            if name in ('sun', 'ember', 'jade', 'ruby'):
                a += .5 * (1 - abs(16-x)/16)
            rgb = [round(int(b + a*(l-b))) for b, l in zip(bytes.fromhex(base), bytes.fromhex(light))]
            atlas.putpixel((u+x, v+y), (*rgb, 1 if 6 <= index <= 9 else 255))

atlas.save(RP / 'textures/entity/mobs/ascent_echo.png')


def units(p):
    return [round(c * 16, 3) for c in p]


def bone(name, parent, pivot):
    node = dict(name=name, pivot=units(pivot), cubes=[])
    if parent:
        node['parent'] = parent
    bones.append(node)
    return node['cubes']


def box(node, mat, center, dims, angle=0, tilt=0):
    size = units(dims)
    uv = {}
    for side in ('north', 'south', 'east', 'west', 'up', 'down'):
        w = size[2 if side in ('east','west') else 0]
        h = size[2 if side in ('up','down') else 1]
        uv[side] = dict(uv=materials[mat], uv_size=[min(32, max(2, round(i))) for i in (w, h)])
    cube = dict(origin=units([c-d/2 for c,d in zip(center,dims)]), size=size, uv=uv)
    if angle or tilt:
        # Bedrock mirrors the authoring X axis. Match the slope between the endpoints.
        cube.update(pivot=units(center), rotation=[tilt, 0, -angle])
    node.append(cube)


# The plinth is part of the rig. Nothing is written to the world.
root = bone('altar', None, (0,0,0))
for y,w,h,m in [(-.55,4.94,1.1,'rock'),(.25,5,.5,'brick'),(.61,4.55,.22,'gilt'),(.92,4.2,.4,'rock'),
                (2.32,3.48,2.4,'brick'),(3.58,4,.22,'gold'),(3.87,4.45,.38,'iron')]:
    box(root,m,(0,y,0),(w,h,w))
for sign in (-1,1):
    for side in (-1,1):
        for y,w,h,m in [(2,.59,3,'iron'),(3.25,.62,.17,'gold'),(4.7,.48,2.7,'rock'),
                        (5.82,.5,.21,'jade'),(6.42,.27,1,'gilt')]:
            box(root,m,(sign*1.84,y,side*1.84),(w,h,w))
    for axis in (0,2):
        for x in (-1,0,1):
            p=[x,2.27,sign*1.76]
            size=[.13,1.86,.09]
            if axis==0:
                p.reverse()
                size.reverse()
            box(root,'jade' if x==0 else 'gilt',p,size)
        box(root,'gold',(0,2.32,sign*1.83),(.76,.76,.11),45)
        box(root,'void',(0,2.32,sign*1.92),(.55,.55,.1),45)
        box(root,'jade',(0,2.32,sign*1.99),(.27,.27,.09),45)

body = bone('thorax','altar',(0,4,0))
box(body,'void',(0,7.4,0),(2.4,6.5,2.2))
box(body,'flesh',(0,8,0),(3.9,3.7,2.6))
box(body,'ruby',(0,7.7,-1.41),(1.18,2.8,.34))
box(body,'ember',(0,7.9,-1.61),(.46,1.93,.2))
for i in range(4):
    box(body,'iron',(0,4.45+i*.53,.04),(2.1+i*.28,.33,2.42))
for sign in (-1,1):
    for i in range(5):
        box(body,'bone' if i%2==0 else 'gilt',(sign*(1.08+.13*i),6.38+i*.64,-1.52),
            (1.67+.29*i,.32,.42),sign*(35-i*4))
        box(body,'rock',(sign*(1.6+.21*i),6.5+i*.68,.03),(.78,.81,2.73),sign*22)

# Broken solar dial behind the skull. Gaps and displaced fragments break the circle.
dial = bone('dial','thorax',(0,11,1.85))
for j in range(36):
    if j in (2,3,13,20,21,27,32):
        continue
    a = math.radians(j*10)
    def radial(r,z):
        return (r*math.cos(a),11+r*math.sin(a),z)
    r = 5.64 + (.27 if j in (1,14,22,33) else 0)
    box(dial,'gilt',radial(r,1.9),(.38,.95,.48),j*10)
    box(dial,'sun' if j%3==0 else 'ember',radial(r,1.64),(.12,.85,.08),j*10)
    if j%3==0:
        box(dial,'gold',radial(r+.52,1.94),(1.34,.23,.28),j*10)
        box(dial,'jade',radial(r+1.22,1.94),(.22,.22,.25),j*10+45)

head = bone('skull','thorax',(0,11.1,0))
box(head,'iron',(0,11.47,-.1),(5,3.32,3.5))
box(head,'void',(0,10.96,-1.82),(4.62,3.69,1.34))
box(head,'flesh',(0,9.79,-2.51),(2.68,1.43,.26))
box(head,'void',(0,9.74,-2.68),(2.17,1.35,.19))
for sign in (-1,1):
    box(head,'bone',(sign*1.52,12.65,-2.16),(3.07,.63,1.13),sign*24)
    box(head,'gold',(sign*1.45,12.46,-2.76),(2.57,.13,.15),sign*24)
    box(head,'rock',(sign*2.36,11.33,-1.56),(1,2.31,2.2),-sign*16)
    box(head,'bone',(sign*2.04,10.32,-2.27),(.58,2.45,.9),-sign*19)
    for j in range(3):
        box(head,'ruby',(sign*(1.5+.22*j),11+.36*j,-2.65),(.73,.18,.28),sign*23)
    for j in range(3):
        box(head,'bone',(sign*(2.47+j*.52),13.51+j*.94,-.53),
            (1.04-j*.27,1.8-j*.16,1.42-j*.33),-sign*(44-j*18))
        box(head,'gilt',(sign*(2.68+j*.52),13.86+j*.94,-.54),
            (1.12-j*.27,.19,1.5-j*.33),-sign*(44-j*18))
    for j in range(3):
        box(head,'bone',(sign*(.27+j*.46),10.08-j*.15,-2.87),(.24,.59+j*.31,.36),-sign*9)
    box(head,'gold',(sign*.69,13.14,-1.75),(.32,2.7,.46),sign*24)
eye = bone('iris','skull',(0,11.55,-2.8))
for m,z,w,h in [('gilt',-2.56,1.94,1.94),('void',-2.68,1.68,1.68),
                ('ruby',-2.8,1.35,1.35),('sun',-2.92,1.03,1.03),('void',-3.04,.29,1.37)]:
    box(eye,m,(0,11.55,z),(w,h,.2),45 if w==h else 0)
box(eye,'jade',(0,11.55,-3.16),(.09,.88,.13))
jaw = bone('mandible','skull',(0,9.86,-1.44))
box(jaw,'rock',(0,9.19,-2.24),(3.33,.69,1.46))
box(jaw,'gold',(0,8.84,-2.37),(2.22,.18,1.24))
for sign in (-1,1):
    for i in range(3):
        box(jaw,'bone',(sign*(.46*i+.45),9.58,-2.93),(.19,.64+i*.18,.26),sign*11)
    box(jaw,'bone',(sign*1.81,9.29,-2.11),(.32,2.32,.55),sign*32)

# Three pairs of articulated sickles. The lower pair guards the altar.
for label,sign in [('left',1),('right',-1)]:
    for i in range(3):
        y=9.67-1.58*i
        reach=7.35-i*1.12
        tip=y+2.18-i*1.71
        name=label+str(i)
        arm=bone(name,'thorax',(sign*2,y,0))
        dx=reach-1.9
        dy=tip-y
        angle=sign*math.degrees(math.atan2(dy,dx))
        for mat,off,z,thick in [('rock',0,0,1.06),('flesh',-.3,-.59,.43),('ember',-.3,-.82,.12)]:
            box(arm,mat,(sign*(1.9+dx/2),y+dy/2+off,z),(math.hypot(dx,dy),thick,thick*1.14),angle)
        for j in range(3):
            f=.18+j*.28
            x=1.9+dx*f
            box(arm,'iron',(sign*x,y+dy*f+.38,0),(1.42,.82,1.48),angle+sign*18)
            box(arm,'gilt',(sign*(x+.22),y+dy*f+1.07,0),(.32,1.54,.48),-sign*29)
        claw=bone(name+'_claw',name,(sign*reach,tip,0))
        for m,z,w in [('iron',0,1.44),('gold',-.8,1.03),('void',-.97,.78),('jade',-1.23,.44)]:
            box(claw,m,(sign*reach,tip,z),(w,w,w),45)
        for j in range(3):
            x=reach+.41*(j-1)
            box(claw,'bone',(sign*(x+.12),tip-1.23,(j-1)*.72),(.43,2.44,.62),-sign*13,14)
            box(claw,'gilt',(sign*(x-.44),tip-2.86,(j-1)*.72-.62),(.28,1.44,.44),-sign*29,24)

write('models/entity/utilitycraft_ascent_echo.geo.json',{'format_version':'1.16.0','minecraft:geometry':[{
    'description':dict(identifier='geometry.utilitycraft_ascent_echo',texture_width=128,texture_height=128,
                       visible_bounds_width=27,visible_bounds_height=26,visible_bounds_offset=[0,9,0]),'bones':bones}]})

intro={'thorax':{'position':{'0.0':[0,-38,0],'2.0':[0,-38,0],'4.6':[0,6,0],'5.1':[0,0,0]}},
       'skull':{'rotation':{'0.0':[34,0,0],'3.1':[34,0,0],'4.6':[-9,0,0],'5.3':[3,0,0],'7.2':[0,0,0]}},
       'dial':{'rotation':{'0.0':[0,0,-95],'5.2':[0,0,8],'7.0':[0,0,0]}},
       'iris':{'scale':{'0.0':[1,.025,1],'5.05':[1,.025,1],'5.29':[1,1.17,1],'5.55':[1,1,1]}},
       'mandible':{'rotation':{'0.0':[0,0,0],'5.7':[0,0,0],'6.32':[32,0,0],'7.92':[0,0,0]}}}
idle={'thorax':{'position':[0,'2.8*math.sin(query.life_time*68)',0]},
      'dial':{'rotation':[0,0,'query.life_time*4']},
      'mandible':{'rotation':['5+4*math.sin(query.life_time*97)',0,0]},
      'iris':{'scale':[1,'0.96+0.04*math.sin(query.life_time*140)',1]}}
strike={'skull':{'rotation':{'0.0':[0,0,0],'0.93':[-19,0,0],'1.2':[21,0,0],'1.78':[0,0,0]}},
        'mandible':{'rotation':{'0.0':[0,0,0],'1.0':[29,0,0],'1.2':[0,0,0]}}}
gaze = {
    'iris': {'scale': {'0.0':[1,1,1], '1.38':[.23,1.35,1], '1.6':[1.45,1.45,1], '2.1':[1,1,1]}},
    'skull': {'rotation': {'0.0':[0,0,0], '1.28':[-12,0,0], '1.6':[28,0,0], '2.1':[0,0,0]}},
    'dial': {'rotation': {'0.0':[0,0,0], '1.6':[0,0,90], '2.1':[0,0,120]}}
}
claws = {'thorax': {'rotation': {'0.0':[0,0,0], '1.1':[-9,0,0], '1.4':[15,0,0], '2.0':[0,0,0]}}}
tide = {'thorax': {'position': {'0.0':[0,0,0], '1.32':[0,21,0], '1.6':[0,-10,0], '2.3':[0,0,0]}},
        'mandible': {'rotation': {'0.0':[0,0,0], '1.25':[36,0,0], '1.6':[0,0,0]}}}
fracture = {'dial': {'rotation': {'0.0':[0,0,0], '1.55':[0,0,-362], '2.14':[0,0,-360]}},
            'skull': {'rotation': {'0.0':[0,0,0], '0.42':[-23,0,12], '1.6':[-4,0,-7], '2.14':[0,0,0]}}}
for label,sign in [('left',1),('right',-1)]:
    for i in range(3):
        name=label+str(i)
        intro[name]={'rotation':{'0.0':[0,0,sign*(55-i*45)],str(2.1+i*.38):[0,0,sign*(55-i*45)],
                                 str(4.15+i*.39):[0,0,-sign*8],'5.6':[0,0,0]}}
        idle[name]={'rotation':[0,0,f'{sign*4}*math.sin(query.life_time*74+{i*80})']}
        idle[name+'_claw']={'rotation':[f'9*math.sin(query.life_time*96+{i*90})',0,0]}
        strike[name]={'rotation':{'0.0':[0,0,0],'0.88':[0,0,-sign*23],'1.2':[0,0,sign*22],'1.78':[0,0,0]}}
        claws[name]={'rotation':{'0.0':[0,0,0],'1.12':[0,sign*21,-sign*13],
                                 '1.4':[0,-sign*(53-4*i),sign*12],'2.0':[0,0,0]}}
        tide[name]={'rotation':{'0.0':[0,0,0],'1.3':[0,0,-sign*31],'1.6':[0,0,sign*27],'2.3':[0,0,0]}}
        fracture[name+'_claw']={'rotation':{'0.0':[0,0,0],'0.4':[-33,0,sign*44],'1.9':[0,0,0]}}
write('animations/utilitycraft_ascent_echo.animation.json',{'format_version':'1.8.0','animations':{
    'animation.utilitycraft_ascent_echo.'+k:dict(loop=loop,animation_length=seconds,bones=tracks)
    for k,loop,seconds,tracks in [('awaken','hold_on_last_frame',8,intro),('idle',True,4,idle),('strike',False,1.8,strike),
                                 ('gaze',False,2.1,gaze),('claws',False,2,claws),
                                 ('tide',False,2.3,tide),('fracture',False,2.2,fracture)]}})

Image.new('RGBA', (2, 2), (0, 0, 0, 255)).save(RP / 'textures/ui/vorago_black.png')
