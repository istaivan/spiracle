#!/usr/bin/env python3
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
ROOT = Path(__file__).resolve().parents[1]
OUT, ACH, OST = ROOT/"steam"/"assets", ROOT/"steam"/"achievements", ROOT/"steam"/"soundtrack"/"assets"
DESK_ICON = ROOT/"desktop"/"icon.png"
TITLE, SUB = "SPIRACLE", "ORIGINAL SOUNDTRACK"
FONTS = [Path(r"C:\Windows\Fonts\impact.ttf"), Path(r"C:\Windows\Fonts\segoeuib.ttf"), Path(r"C:\Windows\Fonts\arialbd.ttf")]
ACH_DEFS = [
    ("FIRST_EXODUS","1","#00ffcc"),("FIRST_KILL","K","#ff4444"),("FIRST_WAVE","W","#ffcc00"),
    ("CHITIN_100","C1","#00ffaa"),("CHITIN_1000","C2","#ffff00"),("HIGH_SCORE","HS","#ffd700"),
    ("MUSIC_OF_THE_TRACHEA","♪","#00ffcc"),("ALLY_FORMED","Al","#88ccaa"),("SECTOR_OPEN","S","#00ffcc"),
    ("RADAR","Rd","#ff4444"),("STAGE_TWO","2","#ffcc00"),("STAGE_THREE","3","#ffaa00"),
    ("ELITE_FELLED","El","#ff6644"),("BOSS_FELLED","B","#cc2244"),("THREE_STARS","***","#ffd700"),
    ("PICKUP","P","#88aaff"),("RADIO","R","#00ffaa"),("THUMB_SPIRACLE","Th","#88aacc"),
    ("WIN_RUN","Wn","#00ffcc"),("EGG","Eg","#ff88aa"),("LAYOUT","L","#66aa88"),
    ("SWARM","Sw","#ff4444"),("PHEROMONE","Ph","#ff00ff"),("EXODUS_CLOSED","X","#ffe8a0"),
]
def font(size):
    for p in FONTS:
        if p.is_file(): return ImageFont.truetype(str(p), size)
    return ImageFont.load_default()
def cover(im, w, h):
    im = im.convert("RGB"); s = max(w/im.width, h/im.height)
    nw, nh = int(im.width*s+0.5), int(im.height*s+0.5)
    im = im.resize((nw, nh), Image.Resampling.LANCZOS)
    x, y = max(0,(nw-w)//2), max(0,(nh-h)//2)
    return im.crop((x,y,x+w,y+h))
def wordmark(draw, box, title=TITLE, fill="#00ffcc"):
    x0,y0,x1,y1 = box; size = max(16, int((y1-y0)*0.42)); f = font(size)
    while size > 11:
        f = font(size); bb = draw.textbbox((0,0), title, font=f)
        if bb[2]-bb[0] <= (x1-x0)*0.94: break
        size -= 1
    bb = draw.textbbox((0,0), title, font=f)
    x = x0 + ((x1-x0)-(bb[2]-bb[0]))//2; y = y0 + ((y1-y0)-(bb[3]-bb[1]))//2 - bb[1]
    draw.text((x+2,y+2), title, font=f, fill="#041000"); draw.text((x,y), title, font=f, fill=fill)
def first(*ps):
    for p in ps:
        if p.is_file(): return p
def pick_hero():
    p = first(ROOT/"spiracle_gameplay1.jpg", ROOT/"spiracle_gameplay7.jpg", ROOT/"spiracle_gameplay2.jpg")
    return Image.open(p) if p else Image.new("RGB",(1920,1080),"#050b0b")
def pick_title():
    p = first(ROOT/"spiracle_TitleScreenRAW ItchSize.jpg", ROOT/"spiracle_TitleScreenRAW.jpg")
    return Image.open(p) if p else pick_hero()
def save_jpeg(im, path):
    path.parent.mkdir(parents=True, exist_ok=True); im.convert("RGB").save(path,"JPEG",quality=92)
def save_png(im, path):
    path.parent.mkdir(parents=True, exist_ok=True); im.save(path,"PNG")
def make_capsules():
    OUT.mkdir(parents=True, exist_ok=True); hero, title_im = pick_hero(), pick_title()
    for name, size, src, words in [
        ("header_920x430.jpg",(920,430),title_im,True),("small_462x174.jpg",(462,174),title_im,True),
        ("main_1232x706.jpg",(1232,706),hero,True),("vertical_748x896.jpg",(748,896),hero,True),
        ("library_600x900.jpg",(600,900),hero,True),("library_header_920x430.jpg",(920,430),title_im,True),
        ("page_bg_1438x810.jpg",(1438,810),hero,False)]:
        im = cover(src, *size)
        if words:
            d = ImageDraw.Draw(im); wordmark(d, (int(size[0]*0.06), int(size[1]*0.72), int(size[0]*0.94), int(size[1]*0.94)))
        save_jpeg(im, OUT/name)
        if name.startswith("library_600"): save_png(im, OUT/"library_600x900.png")
    save_png(cover(hero,3840,1240), OUT/"library_hero_3840x1240.png")
    logo = cover(title_im,1280,720); d=ImageDraw.Draw(logo); wordmark(d,(40,520,1240,700)); save_png(logo, OUT/"library_logo_1280x720.png")
    icon = cover(title_im,256,256); DESK_ICON.parent.mkdir(parents=True, exist_ok=True); save_png(icon, DESK_ICON)
    save_png(icon.resize((32,32), Image.Resampling.LANCZOS), OUT/"client_icon_32.png")
def make_ost():
    OST.mkdir(parents=True, exist_ok=True); hero = pick_hero()
    for name, size, ext in [("header_920x430",(920,430),"jpg"),("small_462x174",(462,174),"jpg"),("main_1232x706",(1232,706),"jpg"),
        ("vertical_748x896",(748,896),"jpg"),("library_600x900",(600,900),"jpg"),("library_header_920x430",(920,430),"jpg"),
        ("library_logo_1280x720",(1280,720),"png")]:
        im = cover(hero,*size); d=ImageDraw.Draw(im)
        wordmark(d,(int(size[0]*0.06), int(size[1]*0.58), int(size[0]*0.94), int(size[1]*0.78)))
        f=font(max(16,size[1]//18)); bb=d.textbbox((0,0),SUB,font=f)
        d.text(((size[0]-(bb[2]-bb[0]))//2, int(size[1]*0.80)), SUB, font=f, fill="#ffaa00")
        dest=OST/f"{name}.{ext}"; save_png(im,dest) if ext=="png" else save_jpeg(im,dest)
    sleeve=cover(hero,1400,1400); d=ImageDraw.Draw(sleeve); wordmark(d,(40,1180,1360,1320))
    save_jpeg(sleeve, OST/"sleeve_art.jpg"); save_jpeg(sleeve, OST/"album_cover.jpg")
def plate(letter, color, gray=False):
    im=Image.new("RGB",(256,256),"#041000"); d=ImageDraw.Draw(im); fill="#556677" if gray else color
    d.rounded_rectangle((12,12,244,244), radius=18, outline=fill, width=4)
    f=font(36 if len(letter)>2 else 48); bb=d.textbbox((0,0), letter, font=f)
    d.text(((256-(bb[2]-bb[0]))//2, (256-(bb[3]-bb[1]))//2 - bb[1]), letter, font=f, fill=fill)
    return im
def make_achs():
    ACH.mkdir(parents=True, exist_ok=True)
    for api, letter, color in ACH_DEFS:
        save_png(plate(letter,color,False), ACH/f"{api}.png")
        save_png(plate(letter,color,True), ACH/f"{api}_gray.png")
def main():
    make_capsules(); make_ost(); make_achs()
    print("capsules", OUT, "achs", len(list(ACH.glob("*.png"))))
if __name__ == "__main__":
    main()
