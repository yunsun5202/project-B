from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_CELL_VERTICAL_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

ROOT = Path(r"C:\Users\chiyu\Desktop\project B")
OUT_DOCX = ROOT / "日日_系統開發需求定義書與產品需求文件.docx"
FONT_PATH = r"C:\Windows\Fonts\msyh.ttc"
GREEN = "367D62"
DARK = "2D684F"
PALE = "EAF3ED"
BG = "F5F6F2"
INK = "25312A"
MUTED = "78847C"
LINE = "E5EAE4"
ORANGE = "E78A58"

def pil_font(size, bold=False):
    path = FONT_PATH
    if bold and Path(r"C:\Windows\Fonts\msyhbd.ttc").exists():
        path = r"C:\Windows\Fonts\msyhbd.ttc"
    return ImageFont.truetype(path, size)

def rounded(draw, box, radius, fill, outline=None, width=1):
    draw.rounded_rectangle(box, radius=radius, fill="#"+fill, outline=("#"+outline) if outline else None, width=width)

def txt(draw, xy, text, size=18, color=INK, bold=False, anchor=None):
    draw.text(xy, text, font=pil_font(size, bold), fill="#"+color, anchor=anchor)

def line(draw, xy, fill=LINE, width=1):
    draw.line(xy, fill="#"+fill, width=width)

def base_screen(title, nav_active="今日總覽"):
    im = Image.new("RGB", (1600, 960), "#"+BG)
    d = ImageDraw.Draw(im)
    # Sidebar and brand
    d.rectangle((0, 0, 254, 960), fill="#FBFCF9")
    line(d, (254, 0, 254, 960))
    rounded(d, (28, 28, 72, 72), 14, GREEN)
    txt(d, (50, 50), "日日", 20, "FFFFFF", True, "mm")
    txt(d, (85, 29), "日日.", 23, INK, True)
    txt(d, (86, 56), "BETTER, DAILY", 10, "9AA49C", True)
    txt(d, (32, 122), "工作空間", 13, "A0AAA1", True)
    items = [("◫", "今日總覽"), ("↗", "運動紀錄"), ("◎", "目標設定")]
    for idx, (icon, label) in enumerate(items):
        y = 158 + idx * 58
        if label == nav_active:
            rounded(d, (20, y, 234, y+44), 11, PALE)
        txt(d, (48, y+22), icon, 21, GREEN if label == nav_active else MUTED, False, "mm")
        txt(d, (73, y+22), label, 16, GREEN if label == nav_active else MUTED, label == nav_active, "lm")
    rounded(d, (23, 738, 231, 864), 16, "F1F5E8")
    txt(d, (42, 758), "✳", 21, "87A758", True)
    txt(d, (42, 791), "每一點進步", 16, INK, True)
    txt(d, (42, 816), "都值得被記錄。", 16, INK, True)
    txt(d, (42, 843), "慢慢來，也很好。", 12, MUTED)
    rounded(d, (31, 888, 67, 924), 18, "EFC9AD")
    txt(d, (49, 906), "Y", 15, "6A4A38", True, "mm")
    txt(d, (79, 889), "我的健康計畫", 13, INK, True)
    txt(d, (79, 910), "個人空間", 11, MUTED)
    # Top bar
    d.rectangle((255, 0, 1600, 74), fill="#FAFBF8")
    line(d, (255, 74, 1600, 74))
    txt(d, (302, 37), "健康管理  /  "+title, 13, MUTED, False, "lm")
    txt(d, (1010, 37), "11月27日 星期五", 13, MUTED, False, "lm")
    rounded(d, (1195, 18, 1350, 56), 10, "FFFFFF", LINE)
    txt(d, (1272, 37), "+  記錄飲食", 13, "59665D", True, "mm")
    rounded(d, (1360, 18, 1516, 56), 10, GREEN)
    txt(d, (1438, 37), "+  記錄運動", 13, "FFFFFF", True, "mm")
    return im, d

def card(draw, box, radius=16):
    rounded(draw, box, radius, "FFFFFF", "ECEFE9")

def make_dashboard(path):
    im, d = base_screen("今日總覽")
    txt(d, (302, 111), "●  你的健康節奏", 13, "77877B", True)
    txt(d, (302, 146), "早安，今天也為自己留一點時間。", 30, INK, True)
    txt(d, (302, 184), "一點點持續，會慢慢變成很大的改變。", 15, "919B92")
    # Calorie card
    card(d, (302, 220, 888, 510))
    txt(d, (328, 246), "今日熱量", 12, "A1AAA2", True)
    txt(d, (328, 270), "攝取與消耗", 18, INK, True)
    # donut ring
    d.arc((342, 315, 496, 469), 0, 295, fill="#E78A58", width=16)
    d.arc((342, 315, 496, 469), 295, 359, fill="#F7E8DD", width=16)
    txt(d, (419, 381), "1,240", 28, INK, True, "mm")
    txt(d, (419, 411), "已攝取 kcal", 11, MUTED, False, "mm")
    rows = [("●", "攝取", "1,240 kcal", ORANGE), ("●", "運動消耗", "360 kcal", "9BBF91")]
    for i, (ico, label, value, col) in enumerate(rows):
        yy = 340 + i*42
        txt(d, (535, yy), ico, 12, col, True, "lm")
        txt(d, (555, yy), label, 13, MUTED, False, "lm")
        txt(d, (830, yy), value, 14, INK, True, "rm")
    line(d, (535, 430, 850, 430))
    txt(d, (535, 450), "每日目標", 12, MUTED, False, "lm")
    txt(d, (850, 450), "2,000 kcal", 14, INK, True, "rm")
    txt(d, (535, 474), "還有 760 kcal 可安排", 11, "94A098")
    txt(d, (328, 490), "運動消耗另列，目標已含日常活動量估算", 10, "9AA39B")
    # Nutrition card
    card(d, (908, 220, 1516, 510))
    txt(d, (935, 246), "營養目標", 12, "A1AAA2", True)
    txt(d, (935, 270), "今天吃得均衡嗎？", 18, INK, True)
    macros = [("蛋白質", "58", "110", "67A27B", .53), ("碳水化合物", "128", "220", "E3AB68", .58), ("脂肪", "41", "65", "98A5CB", .63)]
    for i, (label, val, goal, col, frac) in enumerate(macros):
        yy = 318 + i*57
        txt(d, (940, yy), label, 13, MUTED, False, "lm")
        txt(d, (1485, yy), f"{val} / {goal} g", 13, INK, True, "rm")
        rounded(d, (940, yy+16, 1485, yy+24), 4, "F0F2EE")
        rounded(d, (940, yy+16, int(940+545*frac), yy+24), 4, col)
    rounded(d, (940, 479, 1095, 500), 10, "EEF5EE")
    txt(d, (1017, 489), "✦ 均衡進行中", 10, "6C9273", True, "mm")
    txt(d, (1484, 489), "調整目標  →", 11, GREEN, True, "rm")
    # Meals card
    card(d, (302, 530, 1516, 913))
    txt(d, (328, 556), "NUTRITION", 11, "A1AAA2", True)
    txt(d, (328, 580), "飲食紀錄", 18, INK, True)
    txt(d, (1485, 580), "＋ 新增飲食", 12, GREEN, True, "rm")
    meal_rows = [("🥗", "雞胸肉藜麥沙拉", "午餐 · 1 份", "420 kcal"), ("🍌", "香蕉與無糖豆漿", "點心 · 1 份", "230 kcal"), ("🍞", "鮭魚酪梨吐司", "早餐 · 1 份", "390 kcal"), ("🥣", "燕麥優格杯", "早餐 · 1 份", "200 kcal")]
    for i, (icon, name, detail, kcal) in enumerate(meal_rows):
        y = 622 + i*68
        if i: line(d, (328, y-12, 1485, y-12), "F0F2EE")
        rounded(d, (330, y, 372, y+42), 12, "FFF3EB" if i==0 else "F3F6F1")
        txt(d, (351, y+21), icon, 20, INK, False, "mm")
        txt(d, (392, y+6), name, 14, INK, True)
        txt(d, (392, y+28), detail, 11, MUTED)
        txt(d, (1484, y+8), kcal, 13, INK, True, "rm")
        txt(d, (1484, y+29), "已記錄  ·  編輯", 10, MUTED, False, "rm")
    im.save(path)

def make_movement(path):
    im, d = base_screen("運動紀錄", "運動紀錄")
    txt(d, (302, 111), "●  TRAINING LOG", 13, "77877B", True)
    txt(d, (302, 146), "運動紀錄，看見每一步累積。", 30, INK, True)
    txt(d, (302, 184), "掌握近期活動、長期進度和本週的小目標。", 15, "919B92")
    card(d, (302, 220, 1035, 643))
    txt(d, (328, 246), "MOVEMENT", 11, "A1AAA2", True)
    txt(d, (328, 272), "運動累積", 18, INK, True)
    for idx, (label, active) in enumerate([("每週",True),("每月",False),("自開始以來",False)]):
        x = 744 + idx*84
        rounded(d, (x, 243, x+80, 274), 9, PALE if active else "F7F8F5")
        txt(d, (x+40, 259), label, 11, GREEN if active else MUTED, active, "mm")
    txt(d, (339, 327), "215", 34, INK, True)
    txt(d, (410, 327), "分鐘", 14, MUTED)
    txt(d, (340, 353), "本週運動時間", 11, MUTED)
    line(d, (490, 322, 490, 383))
    txt(d, (520, 327), "4", 34, INK, True)
    txt(d, (550, 327), "次", 14, MUTED)
    txt(d, (520, 353), "本週完成活動", 11, MUTED)
    rounded(d, (702, 318, 986, 373), 11, "F3F7F0")
    txt(d, (722, 335), "↗  持續累積中", 12, GREEN, True)
    txt(d, (722, 357), "保持你的節奏", 10, MUTED)
    # chart
    x0, y0, x1, y1 = 367, 420, 980, 580
    for j in range(4):
        yy = y0 + j*48
        line(d, (x0, yy, x1, yy), "EDF0EC")
        txt(d, (351, yy), str(90-j*30), 10, "A0AAA1", False, "rm")
    vals = [28, 42, 0, 73, 0, 0, 72]
    day = ["一", "二", "三", "四", "五", "六", "日"]
    for i, v in enumerate(vals):
        bx = 405+i*80
        hh = v/90*142
        if v:
            rounded(d, (bx, y1-hh, bx+38, y1), 8, GREEN if i==6 else "B7D0BE")
        txt(d, (bx+19, 596), day[i], 11, GREEN if i==6 else MUTED, i==6, "mm")
    txt(d, (328, 625), "● 每日運動時間", 10, GREEN)
    txt(d, (985, 625), "依所選區間累積", 10, MUTED, False, "rm")
    # weekly goal / records cards
    card(d, (1055, 220, 1516, 464))
    txt(d, (1080, 246), "YOUR FOCUS", 11, "A1AAA2", True)
    txt(d, (1080, 272), "本週小目標", 18, INK, True)
    txt(d, (1080, 323), "累積運動時間", 13, INK, True)
    txt(d, (1485, 323), "215 / 300", 12, INK, True, "rm")
    rounded(d, (1080, 342, 1485, 350), 4, "F0F2EE")
    rounded(d, (1080, 342, 1370, 350), 4, GREEN)
    txt(d, (1080, 381), "運動次數", 13, INK, True)
    txt(d, (1485, 381), "4 / 5", 12, INK, True, "rm")
    rounded(d, (1080, 400, 1485, 408), 4, "F0F2EE")
    rounded(d, (1080, 400, 1405, 408), 4, ORANGE)
    rounded(d, (1080, 425, 1485, 449), 9, "F7F8F5")
    txt(d, (1094, 437), "再一次，就達成目標了", 10, "62765E", True, "lm")
    card(d, (1055, 484, 1516, 913))
    txt(d, (1080, 510), "TODAY", 11, "A1AAA2", True)
    txt(d, (1080, 536), "今日運動", 18, INK, True)
    rows = [("↗", "晨間慢跑", "跑步 · 30 分鐘", "−225 kcal"), ("⌁", "午休散步", "快走 · 22 分鐘", "−75 kcal"), ("✳", "伸展瑜伽", "瑜伽 · 20 分鐘", "−60 kcal")]
    for i,(ic,name,det,kcal) in enumerate(rows):
        y=590+i*92
        if i: line(d,(1080,y-15,1485,y-15),"F0F2EE")
        rounded(d,(1080,y,1126,y+46),13,"EAF3ED")
        txt(d,(1103,y+23),ic,18,GREEN,True,"mm")
        txt(d,(1140,y+5),name,13,INK,True)
        txt(d,(1140,y+29),det,10,MUTED)
        txt(d,(1485,y+6),kcal,12,INK,True,"rm")
        txt(d,(1485,y+29),"已完成 · 編輯",9,MUTED,False,"rm")
    im.save(path)

def make_goals(path):
    im, d = base_screen("今日總覽")
    # muted background overview backdrop
    overlay = Image.new("RGBA", im.size, (24, 35, 28, 116))
    im = Image.alpha_composite(im.convert("RGBA"), overlay).convert("RGB")
    d = ImageDraw.Draw(im)
    rounded(d, (420, 46, 1210, 918), 24, "FFFFFF", "E7EBE5")
    rounded(d, (461, 77, 505, 121), 14, "EAF3ED")
    txt(d, (483, 99), "◎", 24, GREEN, True, "mm")
    txt(d, (1157, 100), "×", 28, "8B958D", False, "mm")
    txt(d, (461, 144), "YOUR PLAN", 11, "A1AAA2", True)
    txt(d, (461, 173), "設定個人目標", 24, INK, True)
    txt(d, (461, 208), "填入基本資料，取得每日熱量與營養素建議。", 12, MUTED)
    line(d, (461, 240, 1168, 240))
    txt(d, (461, 268), "01", 12, GREEN, True)
    txt(d, (494, 268), "個人資料", 15, INK, True)
    txt(d, (1168, 268), "用於估算每日需求", 11, MUTED, False, "rm")
    def field(x,y,w,label,value,unit=""):
        txt(d,(x,y),label,11,"58655C",True)
        rounded(d,(x,y+21,x+w,y+62),9,"FFFFFF","DDE4DD")
        txt(d,(x+12,y+42),value,12,INK,False,"lm")
        if unit: txt(d,(x+w-12,y+42),unit,10,MUTED,False,"rm")
    field(461,300,335,"公式參考","不指定（取平均）")
    field(814,300,160,"年齡","28","歲")
    field(992,300,176,"身高","165","公分")
    field(461,384,335,"目前體重","60","公斤")
    field(814,384,160,"體重方向","維持")
    field(992,384,176,"活動量","輕度活動")
    field(461,468,707,"目標體重（選填）","留空則以目前體重估算","公斤")
    rounded(d,(461,553,1168,598),10,"F5F8F3","E2EAE0")
    txt(d,(814,576),"計算我的建議  ✳",13,GREEN,True,"mm")
    rounded(d,(461,618,1168,776),13,"F7FAF4","E4ECE1")
    txt(d,(485,642),"DAILY RECOMMENDATION",10,"A1AAA2",True)
    txt(d,(485,666),"你的每日建議",14,INK,True)
    txt(d,(485,713),"2,000",30,GREEN,True)
    txt(d,(585,714),"kcal / 日",12,MUTED)
    for i,(name,num) in enumerate([("蛋白質","110 g"),("碳水","220 g"),("脂肪","65 g")]):
        x=717+i*143
        rounded(d,(x,682,x+130,733),9,"FFFFFF","EBEFE9")
        txt(d,(x+65,699),name,10,MUTED,False,"mm")
        txt(d,(x+65,718),num,12,INK,True,"mm")
    txt(d,(485,754),"依基礎代謝、活動量與目標方向估算，供日常規劃參考。",10,MUTED)
    txt(d,(461,813),"02",12,GREEN,True)
    txt(d,(494,813),"每日與每週目標",15,INK,True)
    txt(d,(1168,813),"可自行微調",11,MUTED,False,"rm")
    rounded(d,(461,846,1168,887),10,GREEN)
    txt(d,(814,866),"儲存目標  →",13,"FFFFFF",True,"mm")
    im.save(path)

def shade(cell, fill):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd"); shd.set(qn("w:fill"), fill); tcPr.append(shd)

def cell_margins(cell, top=95, start=100, bottom=95, end=100):
    tc = cell._tc; tcPr = tc.get_or_add_tcPr()
    tcMar = tcPr.first_child_found_in("w:tcMar")
    if tcMar is None:
        tcMar = OxmlElement("w:tcMar"); tcPr.append(tcMar)
    for m, v in (("top",top),("start",start),("bottom",bottom),("end",end)):
        node = tcMar.find(qn("w:"+m))
        if node is None: node = OxmlElement("w:"+m); tcMar.append(node)
        node.set(qn("w:w"), str(v)); node.set(qn("w:type"), "dxa")

def set_cell_border(cell, color="D9D9D9", size="5"):
    tc = cell._tc; tcPr = tc.get_or_add_tcPr()
    borders = tcPr.first_child_found_in("w:tcBorders")
    if borders is None: borders=OxmlElement("w:tcBorders"); tcPr.append(borders)
    for edge in ("top","left","bottom","right","insideH","insideV"):
        tag="w:"+edge; el=borders.find(qn(tag))
        if el is None: el=OxmlElement(tag); borders.append(el)
        el.set(qn("w:val"),"single"); el.set(qn("w:sz"),size); el.set(qn("w:color"),color)

def set_repeat_table_header(row):
    trPr=row._tr.get_or_add_trPr(); tblHeader=OxmlElement("w:tblHeader"); tblHeader.set(qn("w:val"),"true"); trPr.append(tblHeader)

def set_run_font(run, size=None, bold=None, color=None):
    run.font.name="Microsoft JhengHei"
    run._element.get_or_add_rPr().rFonts.set(qn("w:eastAsia"),"Microsoft JhengHei")
    if size is not None: run.font.size=Pt(size)
    if bold is not None: run.bold=bold
    if color: run.font.color.rgb=RGBColor.from_string(color)

def style_para(paragraph, size=10.5, color=INK, after=5, before=0, line_spacing=1.15):
    paragraph.paragraph_format.space_after=Pt(after); paragraph.paragraph_format.space_before=Pt(before)
    paragraph.paragraph_format.line_spacing=line_spacing
    for r in paragraph.runs: set_run_font(r,size,color=color)

def add_para(doc, text="", size=10.5, bold=False, color=INK, after=5, before=0, align=None):
    p=doc.add_paragraph(); r=p.add_run(text); set_run_font(r,size,bold,color)
    if align is not None: p.alignment=align
    style_para(p,size,color,after,before)
    return p

def add_heading(doc, text, level=1):
    p=doc.add_paragraph(style=f"Heading {level}")
    p.paragraph_format.keep_with_next=True
    r=p.add_run(text); set_run_font(r, 16 if level==1 else 12.5, True, "000000")
    p.paragraph_format.space_before=Pt(8 if level==1 else 5); p.paragraph_format.space_after=Pt(7 if level==1 else 4)
    return p

def add_bullet(doc,text,level=0):
    p=doc.add_paragraph(style="List Bullet")
    p.paragraph_format.left_indent=Inches(.25+level*.18); p.paragraph_format.first_line_indent=Inches(-.15)
    p.paragraph_format.space_after=Pt(3); p.paragraph_format.line_spacing=1.08
    r=p.add_run(text); set_run_font(r,10.2,color=INK)
    return p

def add_table(doc, headers, rows, widths=None, font_size=8.2):
    table=doc.add_table(rows=1, cols=len(headers)); table.alignment=WD_TABLE_ALIGNMENT.CENTER; table.autofit=False
    if widths:
        for i,w in enumerate(widths): table.columns[i].width=Inches(w)
    hdr=table.rows[0]; set_repeat_table_header(hdr)
    for i,h in enumerate(headers):
        c=hdr.cells[i]; shade(c,DARK); cell_margins(c,105,100,105,100); set_cell_border(c)
        c.vertical_alignment=WD_CELL_VERTICAL_ALIGNMENT.CENTER
        p=c.paragraphs[0]; p.paragraph_format.space_after=Pt(0); p.paragraph_format.line_spacing=1.05
        r=p.add_run(h); set_run_font(r,font_size,True,"FFFFFF")
    for ridx,row in enumerate(rows):
        cells=table.add_row().cells
        for i,val in enumerate(row):
            c=cells[i]; c.vertical_alignment=WD_CELL_VERTICAL_ALIGNMENT.CENTER; cell_margins(c); set_cell_border(c)
            if ridx%2: shade(c,"F5F8F6")
            p=c.paragraphs[0]; p.paragraph_format.space_after=Pt(0); p.paragraph_format.line_spacing=1.05
            r=p.add_run(str(val)); set_run_font(r,font_size,color=INK)
        if widths:
            for i,w in enumerate(widths): cells[i].width=Inches(w)
    doc.add_paragraph().paragraph_format.space_after=Pt(1)
    return table

def add_caption(doc,text):
    p=doc.add_paragraph(); p.alignment=WD_ALIGN_PARAGRAPH.CENTER; p.paragraph_format.space_before=Pt(3); p.paragraph_format.space_after=Pt(8)
    r=p.add_run(text); set_run_font(r,9,False,MUTED)

def add_page_field(paragraph):
    r=paragraph.add_run()
    begin=OxmlElement("w:fldChar"); begin.set(qn("w:fldCharType"),"begin")
    instr=OxmlElement("w:instrText"); instr.set(qn("xml:space"),"preserve"); instr.text=" PAGE "
    sep=OxmlElement("w:fldChar"); sep.set(qn("w:fldCharType"),"separate")
    val=OxmlElement("w:t"); val.text="1"
    end=OxmlElement("w:fldChar"); end.set(qn("w:fldCharType"),"end")
    r._r.extend([begin,instr,sep,val,end]); set_run_font(r,8,color="777777")

def setup_doc():
    doc=Document(); sec=doc.sections[0]
    sec.top_margin=Inches(.66); sec.bottom_margin=Inches(.65); sec.left_margin=Inches(.75); sec.right_margin=Inches(.75)
    styles=doc.styles
    for nm in ("Normal","Title","Subtitle","Heading 1","Heading 2","Heading 3","List Bullet"):
        s=styles[nm]; s.font.name="Microsoft JhengHei"; s._element.rPr.rFonts.set(qn("w:eastAsia"),"Microsoft JhengHei")
        s.font.color.rgb=RGBColor.from_string("000000")
    styles["Normal"].font.size=Pt(10.5); styles["Normal"].paragraph_format.line_spacing=1.15
    # Footer with page number
    foot=sec.footer.paragraphs[0]; foot.alignment=WD_ALIGN_PARAGRAPH.RIGHT
    r=foot.add_run("日日｜系統開發需求定義書  ·  "); set_run_font(r,8,color="777777"); add_page_field(foot)
    return doc

def build_docx():
    p_dashboard=ROOT/"ui_dashboard.png"; p_movement=ROOT/"ui_movement.png"; p_goals=ROOT/"ui_goal_settings.png"
    make_dashboard(p_dashboard); make_movement(p_movement); make_goals(p_goals)
    doc=setup_doc()
    # Cover page
    p=doc.add_paragraph(); p.paragraph_format.space_before=Pt(42); p.paragraph_format.space_after=Pt(14)
    r=p.add_run("產品需求文件  /  PRODUCT REQUIREMENTS"); set_run_font(r,10,True,GREEN)
    p=doc.add_paragraph(style="Title"); p.paragraph_format.space_before=Pt(8); p.paragraph_format.space_after=Pt(5)
    r=p.add_run("日日健康管理系統"); set_run_font(r,30,True,"000000")
    p=doc.add_paragraph(); p.paragraph_format.space_after=Pt(28)
    r=p.add_run("系統開發需求定義書與系統規劃書"); set_run_font(r,17,False,"000000")
    add_para(doc,"以每日飲食、運動與營養紀錄為核心，建立個人健康管理的清楚回饋循環。",13,color="536156",after=20)
    # green feature stripe
    t=doc.add_table(rows=1,cols=1); t.autofit=False; t.columns[0].width=Inches(6.9)
    c=t.cell(0,0); shade(c,"EAF3ED"); cell_margins(c,230,250,230,250); set_cell_border(c,"EAF3ED","0")
    p=c.paragraphs[0]; p.paragraph_format.space_after=Pt(8); r=p.add_run("產品定位"); set_run_font(r,11,True,GREEN)
    p=c.add_paragraph(); p.paragraph_format.line_spacing=1.25; p.paragraph_format.space_after=Pt(0)
    r=p.add_run("一款以個人自我管理為目標的健康儀表板。使用者可以記下今天吃了什麼、做了哪些活動，並即時查看熱量、三大營養素與每週運動進度。本文依 Project B 現有原型定義功能基線，並列出正式產品化時需要補齊的系統需求。")
    set_run_font(r,11,color=INK)
    doc.add_paragraph()
    add_table(doc,["文件欄位","內容"],[
        ("版本／日期","1.0　｜　2026 年 11 月 27 日"),
        ("文件目的","供產品、設計、工程與驗收人員作為需求討論及開發規劃依據"),
        ("適用範圍","日日健康管理 Web 原型與第一階段產品化規劃"),
        ("需求依據","Project B 的 README、介面結構、樣式與前端互動程式"),
    ],[1.35,5.55],9)
    doc.add_page_break()

    add_heading(doc,"1 產品概述",1)
    add_para(doc,"日日協助使用者把健康習慣變成可持續的日常紀錄。首頁集中呈現攝取熱量、運動消耗與三大營養素；飲食和運動紀錄支援新增、編輯與刪除；目標頁則提供每日攝取目標、每週運動目標及依個人資料計算的參考建議。",11,after=9)
    add_heading(doc,"1.1 產品目標",2)
    for x in [
        "降低記錄成本：讓使用者能以少量欄位完成飲食或活動紀錄。",
        "提供即時回饋：新增、修改或刪除紀錄後，首頁摘要與累積數據同步更新。",
        "支持持續習慣：以營養進度條、每週運動圖表和小目標呈現累積成果。",
        "保留個人調整空間：目標可先依個人資料估算，再由使用者自行微調。",
    ]: add_bullet(doc,x)
    add_heading(doc,"1.2 目標使用者",2)
    add_table(doc,["角色","主要需求","本期權限"],[
        ("個人使用者","快速記錄飲食與運動、檢視每日和每週進度、修改個人目標。","使用本人資料及偏好；原型以單一瀏覽器空間使用。"),
        ("產品管理／維運人員（規劃）","維護食物資料、回應資料或帳號問題、管理服務狀態。","正式版才納入管理介面及營運權限；目前原型未提供。"),
    ],[1.25,2.7,2.95],8.6)
    add_heading(doc,"1.3 成功指標（建議）",2)
    add_table(doc,["指標","建議定義","首版觀察方式"],[
        ("紀錄完成率","使用者開始新增紀錄後完成儲存的比例。","事件分析；首版先定義事件與基準值。"),
        ("日／週活躍記錄","每週至少完成一筆飲食或運動記錄的使用者比例。","以去識別化彙總事件計算。"),
        ("摘要一致性","任何紀錄異動後，儀表板與清單顯示一致。","功能驗收情境逐項核對。"),
    ],[1.35,3.15,2.4],8.2)
    doc.add_page_break()

    add_heading(doc,"2 範圍與使用流程",1)
    add_heading(doc,"2.1 第一階段產品範圍",2)
    add_table(doc,["納入範圍","說明"],[
        ("今日總覽","顯示每日攝取／運動消耗／熱量目標、營養進度、飲食紀錄。"),
        ("飲食紀錄","搜尋原型內常見食物並按克數換算，或手動輸入熱量與營養；支援編輯與刪除。"),
        ("運動紀錄","選擇活動、輸入時間與熱量；可參考 MET 與體重估算並手動修正。"),
        ("運動累積","檢視每週、近四個月及自開始以來的時間與次數；呈現每週目標進度。"),
        ("目標與偏好","編輯每日／每週目標、個人資料與估算建議；切換介面主題和語言。"),
        ("本機資料保存","現行原型以瀏覽器 localStorage 儲存資料和偏好。"),
    ],[1.55,5.35],8.6)
    add_heading(doc,"2.2 本期不納入的能力",2)
    add_para(doc,"雲端帳號與多裝置同步、社群／教練分享、穿戴裝置串接、醫療診斷或治療建議、經營後台與遠端食品資料庫均非目前原型已具備能力。若產品要支援正式上線或多人使用，需在下一階段確認是否納入並補上相應需求。",10.2,after=8)
    add_heading(doc,"2.3 核心使用流程",2)
    add_table(doc,["流程","步驟","完成結果"],[
        ("新增飲食","總覽按「記錄飲食」→ 搜尋食物或手動輸入 → 設定份量／餐別 → 儲存。","飲食清單、當日熱量和營養素同步更新。"),
        ("新增運動","按「記錄運動」→ 選活動與時間 → 檢視／調整估算 → 儲存。","運動清單、消耗熱量及所選區間累積同步更新。"),
        ("調整目標","開啟目標設定 → 填個人資料並計算建議（可略過）→ 微調目標 → 儲存。","新目標套用於總覽進度和每週目標。"),
        ("修正錯誤紀錄","選取既有紀錄 → 編輯欄位或刪除並確認。","所有相關摘要與統計重新計算。"),
    ],[1.2,3.55,2.15],8.3)
    doc.add_page_break()

    add_heading(doc,"3 功能需求",1)
    add_para(doc,"下列需求以現有原型可見功能為基線。「P0」代表首版必要；產品化建議另於需求描述內標示。",10.2,after=7)
    add_table(doc,["編號／優先級","功能需求","驗收條件"],[
        ("FR-01\nP0 儀表板","依所選日期呈現已攝取熱量、運動消耗、每日熱量目標、剩餘額度及三大營養素進度。","首頁數值與當日有效飲食／運動紀錄加總一致；超過熱量目標時以醒目狀態提示。"),
        ("FR-02\nP0 搜尋食物","依名稱搜尋原型食物清單；選食物後依克數換算熱量、蛋白質、碳水與脂肪。","份量改變會重算四項數值；儲存後記錄餐別、份量及數值。"),
        ("FR-03\nP0 手動飲食","允許輸入餐點名稱、熱量、蛋白質、碳水、脂肪、份量與餐別。","有效欄位輸入後可儲存；紀錄可由清單重新開啟並編輯或刪除。"),
        ("FR-04\nP0 運動紀錄","提供活動類別、紀錄名稱、分鐘數及消耗熱量；支援估算、手動調整、編輯與刪除。","選活動和分鐘後更新 MET 估算；儲存後運動清單、當日消耗和運動統計一致。"),
        ("FR-05\nP0 運動統計","依週、近四個月與全期間彙總運動分鐘、活動次數並顯示圖表。","切換區間時圖表、期間文字和數字同時更新；資料按紀錄日期歸入正確期間。"),
    ],[1.22,2.55,3.13],8.05)
    add_heading(doc,"3.1 功能需求（續）",2)
    add_table(doc,["編號／優先級","功能需求","驗收條件"],[
        ("FR-06\nP0 個人目標","可設定每日熱量與營養素目標、每週運動分鐘；輸入年齡、身高、體重、活動量及方向取得建議。","估算只在必要個人資料有效時執行；使用者可先預覽，再選擇套用或自行輸入目標。"),
        ("FR-07\nP0 同步重算","新增、編輯或刪除紀錄後，重新計算受影響的摘要與統計。","重新載入後資料仍存在；修改項目後相關總計不重複累加。"),
        ("FR-08\nP1 個人偏好","支援綠、黃、藍、橙主題及繁中、英文、日文介面。","切換後介面立即更新，重新載入後偏好仍有效。"),
        ("FR-09\nP1 範圍檢視","運動頁可查看本週分鐘／次數及每週目標完成度。","數值依本週運動紀錄與已儲存目標計算，進度最高顯示至 100%。"),
        ("FR-10\n產品化建議","正式版提供資料匯出／刪除與復原或備份機制；多裝置同步依核定方案實作。","上線前確認個資告知、保留期限、資料刪除與備份還原驗收情境。"),
    ],[1.22,2.55,3.13],8.05)
    doc.add_page_break()

    add_heading(doc,"4 資料與計算規則",1)
    add_heading(doc,"4.1 核心資料項目",2)
    add_table(doc,["資料實體","主要欄位","關聯／用途"],[
        ("使用者設定","性別公式參考、年齡、身高、目前／目標體重、活動量、體重方向、單位偏好。","用於計算建議值與運動消耗估算。原型只保存在瀏覽器。"),
        ("每日目標","每日熱量、蛋白質、碳水、脂肪；每週運動分鐘。","供總覽進度與運動目標呈現。"),
        ("飲食紀錄","識別碼、日期時間、名稱、餐別、份量、熱量、蛋白質、碳水、脂肪、食物來源。","一日多筆；彙總到每日摘要。"),
        ("運動紀錄","識別碼、日期時間、活動類別、名稱、分鐘、MET、體重參考值、估算／實際熱量。","一日多筆；彙總消耗與指定區間統計。"),
        ("介面偏好","主題、語言。","與健康紀錄分開保存，方便套用於介面。"),
    ],[1.2,3.45,2.25],8.1)
    add_heading(doc,"4.2 計算與顯示規則",2)
    add_table(doc,["項目","現行原型邏輯","需求說明"],[
        ("食物份量換算","每 100 克營養值 × 使用克數 ÷ 100。","顯示估算提醒；食品數值依食材、品牌、烹調方式可能不同。"),
        ("運動熱量估算","kcal ≈ MET × 3.5 × 體重(kg) ÷ 200 × 分鐘。","先依活動選項取得 MET，再帶入個人目前體重；允許手動修正。"),
        ("基礎代謝 BMR","Mifflin–St Jeor：10×體重 + 6.25×身高 − 5×年齡 + 性別調整值。","原型調整值：男性 +5、女性 −161、不指定 −78。僅為一般估算。"),
        ("每日熱量建議","TDEE = BMR × 活動係數；減脂約減 250–500 kcal，維持為 TDEE，增重最高加約 300 kcal。","建議值以 10 kcal 為單位取整；呈現計算依據並允許使用者調整。"),
        ("營養素建議","蛋白質約 1.4–1.6 g/kg；脂肪依建議熱量約 27%；剩餘熱量分配給碳水。","須在產品介面表明估算性質，不視為個別醫療或營養師建議。"),
        ("淨額呈現","熱量攝取與運動消耗分列；每日目標已含日常活動量估算。","避免把運動消耗再次加進目標額度，減少重複計算。"),
    ],[1.3,3.0,2.6],7.8)
    add_para(doc,"日期規則：原型以使用者裝置的本地日期記錄活動。正式版須明確指定時區、跨日邊界與歷史資料修改規則。",9.7,color="536156",after=2)
    doc.add_page_break()

    add_heading(doc,"5 系統規劃",1)
    add_heading(doc,"5.1 現況基線與正式版目標",2)
    add_table(doc,["面向","Project B 現況","正式版需求／規劃"],[
        ("前端介面","靜態 HTML、CSS、JavaScript；可在瀏覽器直接開啟。","延續響應式 Web；確認支援瀏覽器、部署方式及是否需要 PWA。"),
        ("資料持久化","使用 localStorage 儲存健康資料與偏好；僅限目前瀏覽器／裝置。","若要跨裝置或避免清除瀏覽器即遺失資料，需採用具驗證的 API 與雲端資料庫。"),
        ("登入與身分","沒有登入、帳號或角色管理。","依營運需求決定是否納入帳號登入、帳號復原及資料隔離。"),
        ("資料來源","內建少量常見食物估值；示範資料預置於首頁。","確認食品資料版權、來源、更新責任與示範資料清除策略。"),
        ("計算執行","在前端完成份量換算、MET 與 BMR／熱量建議。","固定計算規格並做邊界驗證；敏感決策不得由未驗證輸入繞過。"),
        ("維運與監測","未見伺服器、分析、備份或錯誤監測設定。","如正式服務，規劃部署、備份、監控、版本回復及事件處理。"),
    ],[1.15,2.65,3.1],8.0)
    add_heading(doc,"5.2 非功能需求",2)
    add_table(doc,["編號","需求","驗收方向"],[
        ("NFR-01 可用性","桌面與手機瀏覽器皆能完成核心紀錄流程；版面依寬度重排。","確認常見視窗寬度下按鈕與輸入欄可見可操作。"),
        ("NFR-02 易用性","輸入欄標示單位、必填與範圍；儲存成功／失敗有明確回饋。","新使用者可依畫面文字完成新增飲食及運動。"),
        ("NFR-03 無障礙","表單有可讀標籤、鍵盤可操作；狀態不只用顏色表示。","使用鍵盤完成新增、切頁與關閉對話框；狀態有文字或語意標籤。"),
        ("NFR-04 隱私安全","健康資料屬敏感個人資料；蒐集目的、保存方式、刪除權與第三方服務須明確揭露。","上線前完成隱私告知、存取控制、傳輸保護與資料生命週期設計。"),
        ("NFR-05 資料可靠性","紀錄異動後一致保存；正式版需考慮備份、匯出及復原。","重新載入及故障復原後，已確認儲存的紀錄可正確還原。"),
        ("NFR-06 效能","首頁與常用清單應在一般網路與裝置下快速呈現。","建議以首屏載入與新增紀錄回應時間設定量化門檻。"),
    ],[1.3,3.0,2.6],7.9)
    add_heading(doc,"5.3 建議系統元件",2)
    add_para(doc,"若採正式雲端版，系統可由響應式 Web 前端、身分驗證服務、健康資料 API、關聯式或文件資料庫、食品資料維護流程及監控／備份服務組成。這是後續規劃建議；目前 Project B 原型尚未實作伺服器端元件。",10.1,after=2)
    doc.add_page_break()

    add_heading(doc,"6 模擬 UI 圖",1)
    add_para(doc,"以下畫面依 Project B 現有導覽、資料卡片和互動流程整理，用於需求討論與版面溝通。畫面數字為原型示例值。",10.2,after=7)
    p=doc.add_paragraph(); p.alignment=WD_ALIGN_PARAGRAPH.CENTER
    p.add_run().add_picture(str(ROOT/"ui_dashboard.png"),width=Inches(6.9))
    add_caption(doc,"圖 1　今日總覽：熱量摘要、營養素進度與飲食紀錄")
    add_para(doc,"主要區塊：固定導覽、日期與快速記錄入口；上方顯示當日熱量和營養目標；下方提供可選取編輯的飲食清單。",9.7,color="536156",after=1)
    doc.add_page_break()

    add_heading(doc,"6 模擬 UI 圖（續）",1)
    p=doc.add_paragraph(); p.alignment=WD_ALIGN_PARAGRAPH.CENTER
    p.add_run().add_picture(str(ROOT/"ui_movement.png"),width=Inches(6.9))
    add_caption(doc,"圖 2　運動紀錄：區間切換、活動圖表、每週目標及今日活動")
    add_para(doc,"互動重點：切換週／月／全期間，圖表與摘要同步更新；選取活動列可進入編輯；新增運動後更新分鐘、次數與消耗熱量。",9.7,color="536156",after=1)
    doc.add_page_break()

    add_heading(doc,"6 模擬 UI 圖（續）",1)
    p=doc.add_paragraph(); p.alignment=WD_ALIGN_PARAGRAPH.CENTER
    p.add_run().add_picture(str(ROOT/"ui_goal_settings.png"),width=Inches(6.9))
    add_caption(doc,"圖 3　目標設定：個人資料、每日建議預覽與目標儲存")
    add_para(doc,"互動重點：先輸入必要資料並計算參考值；使用者可套用或略過建議，直接編輯每日與每週目標。估算方式與使用限制需在正式版介面中清楚說明。",9.7,color="536156",after=1)
    doc.add_page_break()

    add_heading(doc,"7 驗收基準與交付規劃",1)
    add_heading(doc,"7.1 首版端到端驗收情境",2)
    add_table(doc,["情境","前置條件與操作","預期結果"],[
        ("A 新增食物並驗算","以搜尋食物選一項，輸入 150 克後加入今日飲食。","依 1.5 倍計算熱量和三大營養；首頁與飲食清單顯示相同結果。"),
        ("B 手動補記餐點","輸入名稱、熱量、營養素、餐別與份量後儲存。","記錄可見於清單，當日攝取與營養進度更新。"),
        ("C 新增運動並修改","選擇跑步與時間，套用估算後手動調整熱量，再儲存。","活動列顯示最後儲存值；運動摘要與週圖表同步更新。"),
        ("D 編輯／刪除紀錄","修改一筆飲食或運動紀錄，再刪除其中一筆。","每日總計及運動區間統計依現存紀錄重新計算，不重複累加。"),
        ("E 設定目標及偏好","設定有效個人資料、檢視建議，儲存目標並更換主題／語言。","進度依新目標顯示；重新載入後依已實作的儲存範圍保留設定。"),
    ],[1.15,2.75,3.0],8.05)
    add_heading(doc,"7.2 建議交付階段",2)
    add_table(doc,["階段","工作項目","完成條件"],[
        ("0 需求確認","確認目標平台、帳號／雲端範圍、資料匯出刪除政策、食品資料來源、時區與單位。","產品與工程簽認範圍及未決事項。"),
        ("1 原型整理","修正端到端流程、欄位驗證、空狀態、錯誤提示與手機版畫面。","核心流程可由需求驗收情境操作完成。"),
        ("2 產品化","若需要多裝置和持續保存，建立登入、API、資料庫、備份及隱私告知。","依核定的安全、資料與效能需求通過驗收。"),
        ("3 上線改善","依使用資料檢視紀錄完成率、效能和使用障礙，排序後續改進。","以明確指標決定下一版改善項目。"),
    ],[1.15,3.1,2.65],8.0)
    doc.add_page_break()

    add_heading(doc,"8 風險、假設與待確認事項",1)
    add_table(doc,["議題","已知現況／風險","待確認事項"],[
        ("資料保存範圍","localStorage 不會自動跨裝置同步；使用者清除瀏覽器資料可能失去紀錄。","產品是否要求登入、雲端同步、匯出、刪除與復原？"),
        ("健康估算準確性","食物營養及 MET 消耗為一般估值；個人差異與實際運動強度會造成誤差。","是否要導入正式食品資料源、單位換算與版本更新流程？"),
        ("健康安全表述","BMR 與營養素目標供日常規劃參考，不能視為醫療診斷。","確認法務／健康專業審閱者與介面免責說明。"),
        ("示範紀錄","目前首頁含示範運動、飲食與累積圖表資料。","正式環境是否移除範例資料或明確標示 demo？"),
        ("日期與單位","原型使用裝置本地日期，體重採公斤、食物份量採克。","確認時區、日期編輯、磅／英制需求與地區化規格。"),
        ("語言完整度","介面提供中、英、日切換；翻譯為前端字詞表。","確認三語完整覆蓋、食品名稱來源及維護流程。"),
    ],[1.25,2.9,2.75],8.0)
    add_heading(doc,"建議優先決策",2)
    add_para(doc,"在進入正式產品化估工前，先確認兩個範圍選擇：一、是否維持單裝置個人紀錄，或需要帳號與雲端同步；二、首版食品資料是維持少量內建估值，或採用可維護的正式資料來源。這兩項會直接影響資料架構、隱私告知與營運成本。",10.6,after=9)
    add_heading(doc,"需求基線摘要",2)
    add_para(doc,"首版核心價值是讓使用者能快速記錄飲食和運動，並在同一個介面看見每日營養狀態與每週運動累積。Project B 已具備前端互動原型；正式上線前仍需依本文件確認資料保存方式、使用者身分、資料可靠性與健康估算的產品責任。",11,after=0)
    doc.core_properties.title="日日健康管理系統開發需求定義書與產品需求文件"
    doc.core_properties.subject="Project B 系統規劃與產品需求"
    doc.core_properties.author="日日產品團隊"
    doc.save(OUT_DOCX)

def make_contact_sheet():
    imgs=[Image.open(ROOT/n).convert("RGB") for n in ("ui_dashboard.png","ui_movement.png","ui_goal_settings.png")]
    gap=34; margin=36; label_h=70; w=max(x.width for x in imgs)+margin*2
    h=margin*2+sum(x.height+label_h+gap for x in imgs)-gap
    out=Image.new("RGB",(w,h),"#F5F6F2"); d=ImageDraw.Draw(out)
    captions=["01  今日總覽", "02  運動累積與紀錄", "03  個人目標設定"]
    y=margin
    for img,cap in zip(imgs,captions):
        txt(d,(margin,y+22),cap,22,INK,True)
        y+=label_h
        out.paste(img,(margin,y)); y+=img.height+gap
    out.save(ROOT/"日日_UI模擬圖.png")

if __name__=="__main__":
    build_docx()
    make_contact_sheet()
    print(OUT_DOCX)
