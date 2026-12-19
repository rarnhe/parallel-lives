"""Generate the replaceable paper theatre fixtures. Never overwrite an existing assets tree."""
from PIL import Image,ImageDraw
from pathlib import Path
from math import sin,cos,pi
root=Path('assets')
root.mkdir()
groups={'1L':'风筝 秋千 小溪 初雪 球场 夏末','1R':'花园 晴天 水边 纸船 初雪 生日 远足','2L':'入学 操场 远足 图书馆 中学 大学 毕业','2R':'小学 读书 运动会 中学 大学 毕业','3L':'出发 车站 初入职场 加班 深圳','3R':'远行 新家 第一份工作 清晨 深圳','4':'相遇 相识 相知 约会 旅行 归家 求婚 领证 婚礼 未来'}
ink='#24394b'
cream='#fff7df'
red='#c76044'
gold='#edaf51'
def oval(x,y,r,c,h=None):
    h=h or r
    d.ellipse((x-r,y-h,x+r,y+h),fill=c)
def line(points,c,w):
    d.line(points,fill=c,width=w,joint='curve')
def person(x,f,s,step):
    direction=-1 if f else 1
    def p(a,b): return (x+direction*a*s,1760-b*s)
    def stroke(coords,c,w):line([p(a,b) for a,b in coords],c,int(w*s))
    skin='#f6be8d'
    coat=cream if j and n==9 else (red if f else '#336287')
    for k in (-1,1):
        foot=k*(155 if step else 73)
        stroke([(k*39,480),(foot,35),(foot+59,30)],ink,66)
    oval(*p(0,938),211*s,ink)
    if f: oval(*p(-142,1075),101*s,ink)
    oval(*p(48,910),161*s,skin)
    oval(*p(-65,1051),181*s,ink,110*s)
    oval(*p(142,931),11*s,ink)
    oval(*p(87,866),26*s,'#e58f70',14*s)
    if a==2:
        stroke([(-125,670),(-176,435)],gold,120)
    d.polygon([p(-98,758),p(91,758),p(206 if f else 131,345),p(-205 if f else -126,345)],coat)
    stroke([(-97,740),(102,740),(124,620)],gold,43)
    stroke([(-52,660),(38,524),(265,490 if j else 615 if step else 425)],skin,59)
    stroke([(-58,670),(31,519),(187,510 if j else 576 if step else 460)],'#db916b' if f else '#518994',86)
for group,names in groups.items():
    a=int(group[0])
    j=a==4
    f=group.endswith('R')
    W=4096 if j else 2048
    for n,name in enumerate(names.split(),1):
        path=root/f'{group}{n:02}_{name}'
        path.mkdir()
        for layer in ['0','1','2','3','4','4-1']:
            im=Image.new('RGBA',(W,2048))
            d=ImageDraw.Draw(im)
            if layer=='0':
                d.rounded_rectangle((18,18,W-18,2029),100,['#f0d1af','#d9e3db','#f4dfca'][n%3] if j else '#f7d7c7' if f else '#c9dfe3')
                oval(W*.72,490,230,cream)
                for x,y in [(370,400),(W-480,710)]:
                    for k in range(3):oval(x+111*k,y,144,cream,58+k%2*60)
            elif layer=='1':
                for x in range(0,W,260):
                    y=int(1000+230*sin(x+n))
                    if a==1 or j and n%2:
                        oval(x,y+440,550,'#94b2a1',510)
                    else:
                        d.rectangle((x,y,x+252,1550),'#83a0aa')
                        for b in range(y+50,1400,108):
                            line([(x+50,b),(x+190,b)],cream,30)
                oval(W/2,1610,W*.66,'#abbc91',316)
            elif layer=='2':
                for x in [280,W-280]:
                    line([(x,1570),(x,823)],ink,36)
                    oval(x,851,201,'#488780',360)
                    oval(x-88,778,105,'#76a492',201)
                oval(W/2,1790,W*.72,'#e3bd86',272)
                oval(W/2,1760,W*.24,'#c99167',47)
            elif layer=='3':
                for x in range(20,W,90):
                    y=int(1950-146*cos(x/W*2*pi)+57*sin(x+n))
                    line([(x,2048),(x+12,y)],'#275353',29)
                    oval(x,y,52,[red,gold,cream][(x+n)%3])
                    oval(x,y,19,ink)
            else:
                for female in ([False,True] if j else [f]):
                    person(W/2+((265 if female else -265) if j else 0),female,[0,.73,.92,1.09,1][a],layer=='4-1')
            im.save(path/(layer+'.png'),compress_level=2)
