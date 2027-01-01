# 로비 배경, 소품, 장로 그림을 만드는 스크립트. 결과는 /tmp/lobby-art 에 나온다 (lobby.png=backdrop, p_*.png=소품, stand.png 마지막 칸=장로).
from PIL import Image, ImageDraw
import random, math
import os; W=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../www/assets/')
O='/tmp/lobby-art/'; os.makedirs(O,exist_ok=True)
random.seed(7)
NAMES='default inkronin cyberninja shadowbrawler frostknight crimsonstriker thundermonk mechaboxer goldenchamp'.split()
half=lambda im: im.resize((im.width//2,im.height//2),0)
# standing pose for everyone, native dots
st=Image.new('RGBA',(160*9,160))
for i,n in enumerate(NAMES):
    c=half(Image.open(W+f'fighters/ext_{n}.png').convert('RGBA').crop((960,320,1280,640))); st.paste(c,(i*160,0))
# elder = ronin, aged
e=st.crop((160,0,320,160)); p=e.load()
for y in range(160):
    for x in range(160):
        r,g,b,a=p[x,y]
        if not a: continue
        l=(r+g+b)/3; sat=max(r,g,b)-min(r,g,b)
        if y<31 and 66<=x<=99 and not(y>=26 and 79<=x<=93) and sat<30 and l<120:
            edge=any(not(0<=x+i<160 and 0<=y+j<160) or p[x+i,y+j][3]==0 for i,j in((1,0),(-1,0),(0,1),(0,-1)))
            if edge: p[x,y]=(58,50,72,255)
            else: k=min(1,l/80); p[x,y]=(int(178+62*k),int(174+60*k),int(190+44*k),255)
        elif y>=31 and sat<34 and l<95:
            p[x,y]=(int(l*.95+20),int(l*.55+14),int(l*.62+24),a) if l>30 else (26,16,26,a)
beard={34:(81,91),35:(80,92),36:(80,92),37:(80,92),38:(80,92),39:(81,92),40:(81,91),41:(82,91),42:(82,91),43:(83,90),44:(83,90),45:(84,90),46:(84,89),47:(85,89),48:(86,88)}
for y,(a,b) in beard.items():
    for x in range(a,b+1):
        if y<37 and 82<x<87 : continue
        c=(244,240,236) if (x+y//2)%4 else (200,194,208)
        if x in(a,b) : c=(150,140,166)
        p[x,y]=c+(255,)
for x in range(84,91): p[x,33]=(236,232,232,255)
st2=Image.new('RGBA',(1600,160)); st2.paste(st,(0,0)); st2.paste(e,(1440,0)); st2.save(O+'stand.png',optimize=True)
half(Image.open(W+'fighters/sheet_default.png').convert('RGBA')).save(O+'hero.png',optimize=True)
half(Image.open(W+'fighters/sheet_monsters_boss.png').convert('RGBA').crop((768,0,1024,256))).save(O+'dummy.png',optimize=True)
g=[half(Image.open(W+f'fighters/sheet_{n}.png').convert('RGBA')) for n in('goldenchamp',)]; g[0].save(O+'rival.png',optimize=True)
k=Image.open(W+'story/kids.png').convert('RGBA'); k.crop((0,0,256,384)).save(O+'kids.png',optimize=True)
for s in 'EclipseDojo MidnightStreet NeonSubway RooftopRain SkyTemple VolcanoForge'.split():
    Image.open(W+f'stages/{s}.png').convert('RGB').resize((768,320),0).save(O+s+'.png',optimize=True)
Image.open(W+'ui/menu_icon_sheet_alpha.png').convert('RGBA').resize((512,256),Image.LANCZOS).save(O+'icons.png',optimize=True)

# lobby backdrop: village cropped above the fence + stone plaza.  768 x 288 dots
bg=Image.open(W+'stages/MidnightStreet.png').convert('RGB').resize((768,320),0).crop((0,46,768,264))
L=Image.new('RGB',(768,288)); L.paste(bg,(0,0)); d=ImageDraw.Draw(L)
d.rectangle((0,218,767,287),fill=(30,18,26))
d.rectangle((0,217,767,218),fill=(138,92,78)); d.rectangle((0,219,767,221),fill=(74,46,52))
y=222; h=6
while y<288:
    w=int(26+ (y-218)*.75); off=random.randint(0,w)
    x=-off
    while x<768:
        ww=w+random.randint(-5,7); cx=x+ww/2
        warm=max(0,1-min(abs(cx-384),420)/420); lan=sum(math.exp(-((cx-q)/46)**2) for q in(56,106,205,560,640))
        v=random.uniform(-5,5)-(y-222)*.18
        c=(int(64+22*warm+24*lan+v),int(52+12*warm+13*lan+v),int(70+2*warm+1*lan+v))
        d.rectangle((x+1,y+1,x+ww-1,min(287,y+h-1)),fill=c)
        d.line((x+2,y+1,x+ww-2,y+1),fill=tuple(min(255,int(q*1.28)) for q in c))
        d.line((x+2,min(287,y+h-1),x+ww-1,min(287,y+h-1)),fill=tuple(int(q*.72) for q in c))
        for _ in range(ww*h//70):
            a,b=random.randint(x+2,x+ww-2),random.randint(y+2,max(y+2,min(286,y+h-2)))
            if 0<=a<768:d.point((a,b),fill=tuple(int(q*random.choice((.86,1.13))) for q in c))
        x+=ww
    y+=h; h=int(h*1.35)+1
L.save(O+'lobby.png',optimize=True)

# props, native dots, 2.5x in game
def prop(w,h): im=Image.new('RGBA',(w,h)); return im,ImageDraw.Draw(im)
INK=(24,14,20);WD=(66,38,32);WM=(104,62,44);WL=(150,96,60);BR=(222,166,78);BRD=(150,98,42);RD=(168,42,46);RDD=(108,24,38);CR=(240,222,188);CRD=(196,168,134)
def box(d,x,y,w,h,c=WM,hi=WL,lo=WD):
    d.rectangle((x,y,x+w-1,y+h-1),fill=c,outline=INK); d.line((x+1,y+1,x+w-2,y+1),fill=hi); d.line((x+1,y+h-2,x+w-2,y+h-2),fill=lo)
def sign(d,x,y,w,h,ic):
    box(d,x,y,w,h,(44,22,26),BRD,INK); d.rectangle((x+1,y+1,x+w-2,y+h-2),outline=BR)
# shop stall
im,d=prop(92,86)
box(d,8,16,4,68);box(d,80,16,4,68);d.rectangle((12,22,79,60),fill=(40,22,30))
for r in range(2):
    yy=32+r*15; d.rectangle((12,yy+8,79,yy+9),fill=WL); d.line((12,yy+10,79,yy+10),fill=WD)
    for i in range(7):
        x=15+i*9; c=[(76,164,150),(196,72,78),(226,180,92),(130,96,190),(222,214,198)][(i*3+r)%5]
        if (i+r)%3: d.ellipse((x,yy+1,x+6,yy+7),fill=c,outline=INK); d.point((x+2,yy+3),fill=(255,250,230)); d.line((x+2,yy,x+4,yy),fill=INK)
        else: d.rectangle((x,yy-2,x+5,yy+7),fill=c,outline=INK); d.line((x+1,yy+2,x+4,yy+2),fill=CR)
for i in range(11):
    x=2+i*8; c=CR if i%2 else RD; lo=CRD if i%2 else RDD
    d.polygon([(x+3-(i-5)*.5,2),(x+10-(i-5)*.5,2),(x+7,19),(x,19)],fill=c); d.rectangle((x,19,x+7,23),fill=lo); d.line((x+1,24,x+6,24),fill=lo)
d.line((4,1,88,1),fill=BR)
box(d,2,60,88,24);[d.line((x,63,x,80),fill=WD) for x in range(12,88,11)]; d.rectangle((2,60,89,62),fill=WL,outline=INK); d.rectangle((36,66,55,78),fill=RDD,outline=BR); d.ellipse((42,68,49,75),fill=BR,outline=BRD); d.point((45,71),fill=INK)
im.save(O+'p_shop.png')
# notice board
im,d=prop(74,82)
box(d,8,16,5,66);box(d,61,16,5,66);box(d,4,20,66,44,(88,52,40));d.rectangle((8,24,65,59),fill=(62,34,32))
for x,y2,w,h,s in((11,26,15,20,0),(29,27,17,26,1),(49,25,14,18,0),(12,48,14,10,0),(50,46,13,12,0)):
    d.rectangle((x,y2,x+w-1,y2+h-1),fill=CR if not s else (250,236,206)); d.line((x,y2+h-1,x+w-1,y2+h-1),fill=CRD)
    for q in range(3,h-3,3): d.line((x+2,y2+q+1,x+w-3-(q%4),y2+q+1),fill=(122,94,84))
    d.rectangle((x+w//2-1,y2,x+w//2,y2+1),fill=RD)
d.rectangle((40,45,44,49),fill=RD)
d.polygon([(0,18),(8,8),(66,8),(74,18)],fill=(58,50,72),outline=INK);[d.line((x,9,x-3+(x-37)//9,17),fill=(36,30,48)) for x in range(10,68,6)];d.line((8,8,66,8),fill=(112,100,132))
im.save(O+'p_board.png')
# banners (duel)
im,d=prop(56,100)
for x,c,lo,f in((6,RD,RDD,0),(34,(34,66,98),(20,38,64),1)):
    d.rectangle((x,2,x+1,99),fill=WD); d.rectangle((x-1,0,x+2,3),fill=BR); d.line((x,8,x+18,8),fill=WL)
    d.rectangle((x+3,9,x+18,66),fill=c); d.rectangle((x+15,9,x+18,66),fill=lo); d.polygon([(x+3,66),(x+10,60),(x+18,66)],fill=(0,0,0,0)); d.line((x+4,11,x+17,11),fill=BR); d.line((x+4,57,x+17,57),fill=BR)
    for q in range(3):
        yy=18+q*13; d.ellipse((x+5,yy,x+15,yy+10),outline=CR); d.line((x+7,yy+2,x+13,yy+8),fill=CR); d.line((x+13,yy+2,x+7,yy+8),fill=CR)
im.save(O+'p_flags.png')
# podium with trophy
im,d=prop(70,62)
box(d,24,34,22,28,(70,34,40),(150,70,66),(44,20,28));box(d,2,44,22,18,(70,34,40),(150,70,66),(44,20,28));box(d,46,49,22,13,(70,34,40),(150,70,66),(44,20,28))
d.rectangle((30,42,39,51),fill=BR,outline=BRD); d.rectangle((9,49,16,55),fill=(200,204,214),outline=(120,120,140)); d.rectangle((53,53,60,58),fill=(190,116,74),outline=(120,66,40))
d.ellipse((24,10,45,26),outline=BRD); d.ellipse((25,11,44,25),outline=BR); d.polygon([(27,6),(42,6),(40,20),(36,25),(33,25),(29,20)],fill=BR,outline=INK); d.line((30,8,31,18),fill=(255,240,190)); d.rectangle((33,25,36,29),fill=BRD); d.rectangle((29,29,40,33),fill=BR,outline=INK)
im.save(O+'p_podium.png')
# storage chests with brass fittings
im,d=prop(84,64)
def chest(x,y,w,h,c=(92,34,36)):
    box(d,x,y,w,h,c,(160,70,60),(52,18,26)); 
    for a,b in((x+1,y+1),(x+w-6,y+1),(x+1,y+h-6),(x+w-6,y+h-6)): d.rectangle((a,b,a+4,b+4),fill=BR,outline=BRD)
    m=x+w//2; d.ellipse((m-5,y+h//2-5,m+4,y+h//2+4),fill=BR,outline=BRD); d.rectangle((m-1,y+h//2-1,m,y+h//2+2),fill=INK); d.line((x+6,y+h//2,m-6,y+h//2),fill=(44,16,24)); d.line((m+5,y+h//2,x+w-7,y+h//2),fill=(44,16,24))
chest(4,36,44,28);chest(48,40,34,24,(52,40,66));chest(12,10,36,26,(44,50,66))
d.rectangle((52,34,74,39),fill=(60,150,110),outline=INK); d.rectangle((55,29,72,34),fill=(210,70,80),outline=INK); d.line((57,30,70,30),fill=(250,150,150))
im.save(O+'p_chest.png')
# stone lantern
im,d=prop(30,62)
S=(112,98,116);SL=(160,144,156);SD=(66,54,74)
d.polygon([(0,16),(14,4),(15,4),(29,16)],fill=S,outline=INK);d.line((8,11,14,6),fill=SL);d.rectangle((13,0,16,5),fill=S,outline=INK);d.rectangle((6,17,23,31),fill=S,outline=INK);d.rectangle((9,19,20,29),fill=(255,206,120));d.rectangle((12,21,17,29),fill=(255,244,200));d.line((14,19,14,29),fill=SD);d.rectangle((3,31,26,35),fill=S,outline=INK);d.rectangle((11,35,18,54),fill=S,outline=INK);d.line((12,36,12,53),fill=SL);d.rectangle((3,54,26,61),fill=S,outline=INK);d.line((4,55,25,55),fill=SL)
im.save(O+'p_lantern.png')
