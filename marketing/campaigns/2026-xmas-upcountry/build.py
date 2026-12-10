"""Build the Christmas campaign drafts as full designer layouts.

Writes marketing/drafts/2026-12-10-xmas-upcountry-v2.json for scripts/push_marketing_drafts.py.
"""
import json
import math
from urllib.parse import quote

ROOT = str(__import__("pathlib").Path(__file__).resolve().parents[3])
SITE = "https://vitorra.org"
IMG = SITE + "/email/xmas/"
ICON = IMG + "icons/"
WA_NUM = "256740026294"
TEL = "tel:+256740026294"
GOLD, GOLD_DARK, INK, IVORY, LIFT = "#C5B27A", "#7A6020", "#1E1E1E", "#F4EEDF", "#FAFAF8"
FONT = "Arial,Helvetica,sans-serif"
SERIF = "Georgia,'Times New Roman',serif"


def utm(path, content):
    sep = "&" if "?" in path else "?"
    frag = ""
    if "#" in path:
        path, frag = path.split("#", 1)
        frag = "#" + frag
        sep = "&" if "?" in path else "?"
    return f"{SITE}{path}{sep}utm_source=email&utm_medium=email&utm_campaign=xmas-upcountry&utm_content={content}{frag}"


def wa(text):
    return f"https://wa.me/{WA_NUM}?text={quote(text)}"


# ── blocks ──────────────────────────────────────────────────────────────────
def logo():
    return {"type": "logo", "props": {"width": 84, "paddingY": 22}}


def hero(src, alt, link):
    return {"type": "image", "props": {"src": IMG + src, "alt": alt, "width": 100, "link": link, "paddingY": 0, "paddingX": 0}}


def heading(text, size=24, bg=None, color=INK, align="left", py=10):
    p = {"text": text, "size": size, "color": color, "align": align, "font": "georgia", "weight": "bold", "paddingY": py}
    if bg:
        p["background"] = bg
    return {"type": "heading", "props": p}


def text(html, size=16, bg=None, color=None, align="left", py=10, px=32):
    p = {"html": html, "size": size, "align": align, "lineHeight": 1.6, "paddingY": py, "paddingX": px}
    if bg:
        p["background"] = bg
    if color:
        p["color"] = color
    return {"type": "text", "props": p}


def button(label, url, color=GOLD, fg=INK, full=True, align="center", py=8, bg=None):
    p = {"label": label, "url": url, "color": color, "textColor": fg, "size": 17, "align": align, "radius": 30, "fullWidth": full, "paddingY": py}
    if bg:
        p["background"] = bg
    return {"type": "button", "props": p}


def spacer(h=16, bg=None):
    p = {"height": h}
    if bg:
        p["background"] = bg
    return {"type": "spacer", "props": p}


def divider():
    return {"type": "divider", "props": {"color": "#E8E1CF", "thickness": 1, "width": 100, "paddingY": 8}}


def photo_text(src, alt, html, link=None, side="left"):
    p = {"src": IMG + src if not src.startswith("http") else src, "alt": alt, "html": html, "imageSide": side, "imageWidth": 40, "size": 15, "paddingY": 14}
    if link:
        p["link"] = link
    return {"type": "columns", "props": p}


# ── rich-text pieces (tables keep their look in every inbox) ───────────────
def tiles(items, cols=4, dark=False):
    """Tap-to-choose cards: [(icon, label, sub, url)]. Each card is one link, so every tap is counted."""
    card_bg, border, label_c, sub_c = (("#2A2A2A", "#3A3A3A", "#FFFFFF", "#D4C49A") if dark else (LIFT, "#E8E1CF", INK, GOLD_DARK))
    w = math.floor(100 / cols)
    cells = []
    for icon, label, sub, url in items:
        cells.append(
            f'<td width="{w}%" style="width:{w}%;padding:5px;vertical-align:top;text-align:center;">'
            f'<a href="{url}" style="display:block;text-decoration:none;background:{card_bg};border:1px solid {border};border-radius:14px;padding:14px 6px 12px;">'
            f'<img src="{ICON}{icon}.png" width="52" height="52" alt="" style="display:block;width:52px;height:52px;margin:0 auto 8px;border:0;">'
            f'<span style="display:block;font-family:{FONT};font-size:14px;font-weight:bold;line-height:1.3;color:{label_c};">{label}</span>'
            + (f'<span style="display:block;font-family:{FONT};font-size:12px;line-height:1.35;color:{sub_c};margin-top:3px;">{sub}</span>' if sub else "")
            + "</a></td>"
        )
    rows = ["".join(cells[i:i + cols]) for i in range(0, len(cells), cols)]
    return '<table width="100%" style="width:100%;border-collapse:collapse;">' + "".join(f"<tr>{r}</tr>" for r in rows) + "</table>"


def icon_rows(items, dark=False):
    """Icon + short line, stacked: [(icon, bold, rest)]."""
    c_b, c_r = ("#FFFFFF", "#CFCFCF") if dark else (INK, "#454545")
    out = '<table width="100%" style="width:100%;border-collapse:collapse;">'
    for icon, bold, rest in items:
        out += (
            f'<tr><td width="56" style="width:56px;padding:6px 12px 6px 0;vertical-align:top;"><img src="{ICON}{icon}.png" width="44" height="44" alt="" style="display:block;width:44px;height:44px;border:0;"></td>'
            f'<td style="padding:6px 0;vertical-align:middle;font-family:{FONT};font-size:15px;line-height:1.45;color:{c_r};"><b style="color:{c_b};">{bold}</b><br>{rest}</td></tr>'
        )
    return out + "</table>"


def steps(items, dark=True):
    """Numbered steps side by side: [(icon, title, line)]."""
    c_t, c_l, num_c = ("#FFFFFF", "#CFCFCF", GOLD) if dark else (INK, "#454545", GOLD_DARK)
    w = math.floor(100 / len(items))
    cells = ""
    for i, (icon, title, line) in enumerate(items, 1):
        cells += (
            f'<td width="{w}%" style="width:{w}%;padding:6px 8px;vertical-align:top;text-align:center;">'
            f'<img src="{ICON}{icon}.png" width="56" height="56" alt="" style="display:block;width:56px;height:56px;margin:0 auto 8px;border:0;">'
            f'<span style="display:block;font-family:{FONT};font-size:12px;letter-spacing:2px;color:{num_c};font-weight:bold;">STEP {i}</span>'
            f'<span style="display:block;font-family:{FONT};font-size:15px;font-weight:bold;color:{c_t};margin:4px 0;">{title}</span>'
            f'<span style="display:block;font-family:{FONT};font-size:13px;line-height:1.45;color:{c_l};">{line}</span></td>'
        )
    return f'<table width="100%" style="width:100%;border-collapse:collapse;"><tr>{cells}</tr></table>'


def talk_row(wa_text, wa_label="WhatsApp us"):
    """Two pill links: WhatsApp and Call."""
    pill = lambda href, bg, fg, icon, label: (
        f'<td width="50%" style="width:50%;padding:4px;text-align:center;">'
        f'<a href="{href}" style="display:block;background:{bg};color:{fg};text-decoration:none;border-radius:30px;padding:11px 8px;font-family:{FONT};font-size:15px;font-weight:bold;">'
        f'<img src="{ICON}{icon}.png" width="22" height="22" alt="" style="width:22px;height:22px;border:0;vertical-align:middle;margin-right:6px;">{label}</a></td>'
    )
    return ('<table width="100%" style="width:100%;border-collapse:collapse;"><tr>'
            + pill(wa(wa_text), "#25D366", "#FFFFFF", "message-circle-wa", wa_label)
            + pill(TEL, INK, "#FFFFFF", "phone-ink", "Call 0740 026 294")
            + "</tr></table>")


def note(t):
    return f'<p style="margin:0;font-size:12px;line-height:1.5;color:#8A8A8A;">{t}</p>'


def signoff(lines):
    return "<p>" + "<br>".join(lines) + "</p>"


def quick_replies(options):
    """One-tap replies that open a ready email to support@ (replies reach the whole team)."""
    cells = ""
    for label, subject, primary in options:
        bg, fg, bd = (GOLD, INK, GOLD) if primary else ("#FFFFFF", INK, "#CFC6B0")
        href = f"mailto:support@vitorra.org?subject={quote(subject)}"
        cells += (f'<td style="padding:4px;text-align:center;"><a href="{href}" style="display:block;background:{bg};color:{fg};border:1px solid {bd};'
                  f'text-decoration:none;border-radius:30px;padding:10px 6px;font-family:{FONT};font-size:14px;font-weight:bold;">{label}</a></td>')
    return f'<table width="100%" style="width:100%;border-collapse:collapse;"><tr>{cells}</tr></table>'


def eyebrow(t, color=GOLD_DARK):
    return f'<p style="margin:0;font-size:12px;letter-spacing:2px;font-weight:bold;color:{color};">{t}</p>'


# ── the emails ──────────────────────────────────────────────────────────────
TIERS = [  # from frontend/src/lib/fet-pricing.ts; monthly = ceil((price - 200,000) / 3), as the buy page works it out
    ("car", "car-front-gold", "Car / Mini-bus", "FET-PRO-FI", 1_891_000),
    ("suv", "car-taxi-front-gold", "SUV / Large car", "FET-PRO-FII", 3_245_000),
    ("lighttruck", "truck-gold", "Light truck", "FET-PRO-FIII", 5_276_000),
    ("heavytruck", "bus-gold", "Heavy truck / bus", "FET-PRO-FIV", 10_015_000),
]
ugx = lambda n: f"UGX {n:,}"


PINE = "#14382B"


def strip(src, alt):
    return {"type": "image", "props": {"src": IMG + src, "alt": alt, "width": 100, "paddingY": 0, "paddingX": 0}}


def star_divider(bg=None):
    p = {"src": IMG + "xmas-divider.png", "alt": "", "width": 100, "paddingY": 10, "paddingX": 32}
    if bg:
        p["background"] = bg
    return {"type": "image", "props": p}


def email_battery():
    finder = lambda c: utm("/products/varta-batteries#varta-finder", c)
    return {
        "name": "Xmas upcountry 1 of 4 (send Thu 11 Dec): battery",
        "subject": "Eh! Ssekukkulu is here. Is your battery ready for the village?",
        "preheader": "Before you go to see jjajja, check the battery. Order early: we import genuine Varta for you in about 1–2 weeks.",
        "design": {"settings": {"canvas": "#F2F2F2", "background": "#FFFFFF", "font": "arial"}, "blocks": [
            logo(),
            strip("xmas-strip.png", "Ssekukkulu Ennungi! Merry Christmas from all of us at Vitorra"),
            hero("hero-battery-xmas.jpg", "Going upcountry? Check your battery before you set off.", finder("1-hero")),
            text("<p>Hello {name}, oli otya? We hope the year has been kind to you.</p>"
                 "<p>Eh, December has come quickly! Very soon everyone will be packing the car with the bags, the gifts for jjajja and the children, "
                 "and heading home for Christmas. Masaka side, Mbale side, Gulu side, wherever home is.</p>"
                 "<p>The last thing you want is the car refusing to start in Lukaya, with the whole family waiting by the road. Bambi! So order early: we import each battery for you, and it is usually ready in 1–2 weeks.</p>", py=18),
            star_divider(),
            heading("Is your battery getting tired?", 22),
            text(icon_rows([
                ("battery-warning-gold", "The car is slow to start in the morning", "You hear it struggling before it catches."),
                ("lightbulb-gold", "The lights go dim when the engine is idling", "Especially at night with the AC or radio on."),
                ("clock-gold", "It has been with you for some years", "Batteries weaken with age, so check it before a long journey."),
            ]), py=4),
            spacer(14),
            heading("What do you drive? Tap it.", 22, bg=PINE, color="#FFFFFF", align="center", py=20),
            text(tiles([
                ("car-front-gold", "Saloon car", "Premio, Corolla, Fielder", finder("1-saloon")),
                ("car-taxi-front-gold", "SUV / 4x4", "RAV4, Harrier, Prado", finder("1-suv")),
                ("bus-gold", "Taxi / van", "14-seater, Hiace", finder("1-taxi")),
                ("truck-gold", "Lorry / truck", "Canter, Fuso, Isuzu", finder("1-truck")),
            ]), bg=PINE, py=4, px=24),
            text(note('<span style="color:#D9E6DE;">Each one opens our battery finder. Pick your vehicle and the Ah on your old battery, and you see the matching Varta with its price, VAT included.</span>'), bg=PINE, py=8, align="center"),
            button("Find my battery", finder("1-button"), bg=PINE, py=16),
            spacer(14),
            heading("No need to move up and down", 22),
            text(icon_rows([
                ("smartphone-gold", "Pay on MTN MoMo, Airtel Money or card", "Right from your phone."),
                ("shield-check-gold", "Genuine Varta, imported for you", "We order it in after you pay, usually ready in 1–2 weeks."),
                ("map-pin-gold", "We call you to pick it", "From our office at Padre Pio House, Plot 32, Lumumba Avenue, Kampala."),
            ]), py=4),
            star_divider(),
            text("<p style=\"margin:0 0 10px;\"><b>Not sure of the size?</b> Just snap your old battery and send us the photo on WhatsApp. We shall tell you which one fits, kale?</p>", py=6),
            text(talk_row("Hello Vitorra, I want a battery for my car. Here is a photo of the old one.", "Send us a photo"), py=4, px=28),
            text(signoff(["Safe journey, and Ssekukkulu Ennungi!", "Webale nnyo,", "<b>The Vitorra team</b>"]), py=18),
        ]},
    }


def email_fuel():
    calc = lambda ms, c: utm(f"/products/fuel-eco-tech?fetcalc=1&m=spend&ms={ms}&t=car#fet-calculator", c)
    buy = lambda c: utm("/products/fuel-eco-tech/buy", c)
    spend = [(300_000, "1-300k"), (600_000, "2-600k"), (1_000_000, "3-1m"), (2_000_000, "4-2m")]
    tile_items = [("fuel-gold", ugx(ms).replace("UGX ", "UGX<br>"), f"save about<br>{ugx(int(round(ms * 0.139, -3)))}", calc(ms, f"2-spend-{tag}")) for ms, tag in spend]
    return {
        "name": "Xmas upcountry 2 of 4 (send Wed 17 Dec): fuel",
        "product": "FET",
        "subject": "Is fuel eating your money this festive season?",
        "preheader": "Fuel Eco Tech, fitted in Kampala. Start with UGX 200,000, pay the rest slowly by slowly.",
        "design": {"settings": {"canvas": "#F2F2F2", "background": "#FFFFFF", "font": "arial"}, "blocks": [
            logo(),
            hero("hero-fuel.jpg", "Travel more this Christmas. Spend less on fuel.", buy("2-hero")),
            text("<p>Hello {name}, greetings from all of us at Vitorra!</p>"
                 "<p>Between going home for Christmas, visiting relatives and the January school runs, the fuel money goes very fast. "
                 "Fuel Eco Tech is a small device we fit on your fuel line. It helps the engine burn the fuel more completely, so the same tank takes you further.</p>", py=18),
            heading("How much do you spend on fuel in a month?", 22, bg=LIFT, py=16),
            text(tiles(tile_items), bg=LIFT, py=4, px=24),
            text(note("Tap your amount to open our savings calculator with it filled in. The saving shown uses the 13.9% fall in fuel use measured on a VW T5 van by CTI GmbH, Germany, in 2025. "
                      "Your vehicle may save more or less depending on the car and how it is driven."), bg=LIFT, py=10, align="center"),
            spacer(8),
            photo_text("fet-square.jpg", "A Fuel Eco Tech device in a Vitorra technician's hand in Kampala",
                       "<p><b style=\"font-family:Georgia,serif;font-size:18px;color:#1E1E1E;\">Fitted by our own team, here in Kampala</b></p>"
                       "<p>No engine changes and no changes to the car's electronics. Every device has a 12-month warranty against manufacturing defects.</p>",
                       link=buy("2-photo")),
            spacer(8),
            heading("Getting it is simple", 22, bg=INK, color="#FFFFFF", align="center", py=18),
            text(steps([
                ("wallet-dark", "Pay UGX 200,000", "Book on our website with MoMo, Airtel Money or card."),
                ("wrench-dark", "We fit it", "At our office or at your place, on the day you choose."),
                ("calendar-check-dark", "Pay the rest in 3 months", "Equal monthly parts, no extra charge."),
            ]), bg=INK, py=6, px=20),
            button("See my price", buy("2-button"), bg=INK, py=18),
            spacer(6),
            text("<p style=\"margin:0 0 10px;\">Want to ask something first? We are around.</p>", py=10, align="center"),
            text(talk_row("Hello Vitorra, I want to know more about Fuel Eco Tech for my vehicle."), py=0, px=28),
            text(signoff(["Merry Christmas and safe travels,", "<b>The Vitorra team</b>"]), py=18),
        ]},
    }


def email_lastdate():
    finder = utm("/products/varta-batteries#varta-finder", "3-battery")
    buy = utm("/products/fuel-eco-tech/buy", "3-fet")
    card = lambda img, alt, title, line, label, url: (
        f'<td width="50%" style="width:50%;padding:6px;vertical-align:top;">'
        f'<a href="{url}" style="display:block;text-decoration:none;background:#FFFFFF;border:1px solid #E8E1CF;border-radius:14px;overflow:hidden;">'
        f'<img src="{IMG}{img}" width="248" alt="{alt}" style="display:block;width:100%;height:auto;border:0;">'
        f'<span style="display:block;padding:12px 14px 4px;font-family:{SERIF};font-size:18px;font-weight:bold;color:{INK};">{title}</span>'
        f'<span style="display:block;padding:0 14px 10px;font-family:{FONT};font-size:13px;line-height:1.45;color:#454545;">{line}</span>'
        f'<span style="display:block;margin:0 14px 14px;background:{GOLD};color:{INK};border-radius:30px;padding:9px;text-align:center;font-family:{FONT};font-size:14px;font-weight:bold;">{label}</span></a></td>')
    cards = ('<table width="100%" style="width:100%;border-collapse:collapse;"><tr>'
             + card("varta-blue.jpg", "A Varta Blue Dynamic car battery", "Varta battery", "Pay online before we close. We import it and call you when it arrives, usually 1–2 weeks.", "Find my battery", finder)
             + card("fet-square.jpg", "A Fuel Eco Tech device", "Fuel Eco Tech", "UGX 200,000 today, the rest over 3 months. We call you to book the fitting.", "Book my fitting", buy)
             + "</tr></table>")
    date_card = (
        f'<table width="100%" style="width:100%;border-collapse:collapse;"><tr>'
        f'<td width="50%" style="width:50%;padding:6px;text-align:center;"><div style="background:{INK};border-radius:14px;padding:16px 8px;">'
        f'<img src="{ICON}calendar-check-dark.png" width="48" height="48" alt="" style="display:block;width:48px;height:48px;margin:0 auto 6px;border:0;">'
        f'<span style="display:block;font-family:{FONT};font-size:11px;letter-spacing:2px;color:{GOLD};font-weight:bold;">LAST DAY BEFORE CHRISTMAS</span>'
        f'<span style="display:block;font-family:{SERIF};font-size:22px;font-weight:bold;color:#FFFFFF;margin-top:4px;">[DATE]</span></div></td>'
        f'<td width="50%" style="width:50%;padding:6px;text-align:center;"><div style="background:{IVORY};border-radius:14px;padding:16px 8px;">'
        f'<img src="{ICON}store-gold.png" width="48" height="48" alt="" style="display:block;width:48px;height:48px;margin:0 auto 6px;border:0;">'
        f'<span style="display:block;font-family:{FONT};font-size:11px;letter-spacing:2px;color:{GOLD_DARK};font-weight:bold;">WE REOPEN ON</span>'
        f'<span style="display:block;font-family:{SERIF};font-size:22px;font-weight:bold;color:{INK};margin-top:4px;">[DATE]</span></div></td></tr></table>')
    return {
        "name": "Xmas upcountry 3 of 4 (send Mon 22 Dec): last date. FILL IN BOTH [DATE]s BEFORE TESTING",
        "subject": "Kindly note: our last fittings before Christmas",
        "preheader": "Fuel Eco Tech fittings until [DATE]. Battery orders are imported and take about 1–2 weeks.",
        "design": {"settings": {"canvas": "#F2F2F2", "background": "#FFFFFF", "font": "arial"}, "blocks": [
            logo(),
            hero("hero-lastdate.jpg", "Last fittings and collections before Christmas.", buy),
            text("<p>Hello {name},</p><p>A quick reminder before the holiday. Our team is also going home for Christmas, so kindly take note of these dates. "
                 "Fuel Eco Tech can still be fitted before you travel. Batteries are imported to order and take about 1–2 weeks, so a battery ordered now will be ready soon after the holiday.</p>", py=18),
            text(date_card, py=2, px=26),
            spacer(10),
            heading("Before we close for the holiday", 22, bg=LIFT, py=16),
            text(cards, bg=LIFT, py=4, px=26),
            spacer(14, bg=LIFT),
            text("<p style=\"margin:0 0 10px;\">Prefer to talk to a person? Call us or send a WhatsApp, we are around until the last day.</p>", py=12, align="center"),
            text(talk_row("Hello Vitorra, I want to order before Christmas."), py=0, px=28),
            text(signoff(["From all of us at Vitorra, we wish you a Merry Christmas and a prosperous New Year.", "<b>The Vitorra team</b>"]), py=18),
        ]},
    }


def email_parts():
    rows = ""
    for tid, icon, label, model, price in TIERS:
        monthly = math.ceil((price - 200_000) / 3)
        url = utm(f"/products/fuel-eco-tech/buy?tier={tid}", f"4-{tid}")
        a = lambda inner: f'<a href="{url}" style="display:block;text-decoration:none;">{inner}</a>'
        rows += (
            f'<tr><td style="padding:5px 0;"><table width="100%" style="width:100%;border-collapse:separate;background:#FFFFFF;border:1px solid #E8E1CF;border-radius:14px;"><tr>'
            f'<td width="52" style="width:52px;vertical-align:middle;padding:10px 0 10px 12px;">' + a(f'<img src="{ICON}{icon}.png" width="44" height="44" alt="" style="display:block;width:44px;height:44px;border:0;">') + '</td>'
            f'<td style="vertical-align:middle;padding:10px;font-family:{FONT};">' + a(f'<span style="display:block;font-size:15px;font-weight:bold;color:{INK};">{label}</span>'
            f'<span style="display:block;font-size:12px;color:#8A8A8A;">{model} &middot; {ugx(price)} fitted</span>') + '</td>'
            f'<td style="vertical-align:middle;text-align:right;padding:10px 12px 10px 0;font-family:{FONT};white-space:nowrap;">' + a(f'<span style="display:block;font-size:12px;color:{GOLD_DARK};">UGX 200,000 today, then</span>'
            f'<span style="display:block;font-size:16px;font-weight:bold;color:{INK};">3 &times; {ugx(monthly)}</span>') + '</td>'
            '</tr></table></td></tr>')
    table = f'<table width="100%" style="width:100%;border-collapse:collapse;">{rows}</table>'
    return {
        "name": "Xmas upcountry 4 of 4 (send Mon 5 Jan): pay in parts",
        "product": "FET",
        "subject": "Happy New Year! Fit Fuel Eco Tech now, pay slowly by slowly",
        "preheader": "We know January is tight. UGX 200,000 today, the rest in 3 monthly parts, no extra charge.",
        "design": {"settings": {"canvas": "#F2F2F2", "background": "#FFFFFF", "font": "arial"}, "blocks": [
            logo(),
            hero("hero-parts.jpg", "Fit it now. Pay slowly by slowly.", utm("/products/fuel-eco-tech/buy", "4-hero")),
            text("<p>Happy New Year, {name}!</p><p>We know January is not easy. School fees, rent, everything comes at once. "
                 "That is why you don't have to pay for Fuel Eco Tech in one go. Pay UGX 200,000 to book, and the rest in 3 equal monthly parts, with no interest and no extra charge.</p>", py=18),
            heading("Tap your vehicle to see your plan", 22, bg=LIFT, py=16),
            text(table, bg=LIFT, py=4, px=26),
            text(note("Instalments are for 1 or 2 vehicles and start a month after fitting. The device stays ours until the last part is paid. Have a fleet? Reply to this email and we shall plan it with you."), bg=LIFT, py=10, align="center"),
            spacer(6),
            text(icon_rows([
                ("wrench-gold", "Fitted by our own team in Kampala", "At our office on Lumumba Avenue or at your place."),
                ("shield-check-gold", "12-month warranty", "Against manufacturing defects, on every device."),
                ("gauge-gold", "See your own result", "Log your fill-ups in your Vitorra account after fitting."),
            ]), py=8),
            button("Choose my vehicle", utm("/products/fuel-eco-tech/buy", "4-button"), py=14),
            text(talk_row("Hello Vitorra, I want to pay for Fuel Eco Tech in parts."), py=6, px=28),
            text(signoff(["Wishing you a blessed 2027,", "<b>The Vitorra team</b>"]), py=18),
        ]},
    }


def email_referral():
    link = "https://vitorra.org/products/fuel-eco-tech/buy?utm_source=whatsapp&utm_medium=referral&utm_campaign=xmas-upcountry"
    share = "https://wa.me/?text=" + quote(
        "I fitted Fuel Eco Tech from Vitorra and it helps with fuel. If you order, put my name in the \"Referred by\" box and you get UGX 100,000 off at fitting: " + link)
    return {
        "name": "Xmas past buyers: referral (send Thu 11 Dec, FET buyers only)",
        "product": "FET",
        "subject": "Webale nnyo! UGX 100,000 for you and a friend this Ssekukkulu",
        "preheader": "That friend who says fuel is eating their money? Share the link and you both benefit.",
        "design": {"settings": {"canvas": "#F2F2F2", "background": "#FFFFFF", "font": "arial"}, "blocks": [
            logo(),
            strip("xmas-strip-thanks.png", "Webale nnyo! Thank you, and Merry Christmas from Vitorra"),
            hero("hero-referral-xmas.jpg", "Share the saving. UGX 100,000 for each of you.", share),
            text("<p>Hello {name}, oli otya?</p><p>Ssekukkulu is around the corner, and we wanted to say webale nnyo for trusting us with your vehicle.</p>"
                 "<p>You know that friend, workmate or taxi owner who is always saying \"fuel is eating my money\"? This Christmas, send them our way and you both get something nice.</p>", py=18),
            heading("How it works", 22, bg=PINE, color="#FFFFFF", align="center", py=20),
            text(steps([
                ("users-gold", "Share the link", "Send it on WhatsApp to anyone who drives."),
                ("gift-red", "They save UGX 100,000", "When they put your name or phone in \"Referred by\"."),
                ("hand-coins-gold", "You get UGX 100,000", "As credit or a free service, once their device is fitted and paid."),
            ]), bg=PINE, py=6, px=20),
            button("Share on WhatsApp", share, color="#25D366", fg="#FFFFFF", bg=PINE, py=20),
            star_divider(),
            text("<p style=\"margin:0;\">Or copy this link and share it anywhere:<br><a href=\"" + utm("/products/fuel-eco-tech/buy", "referral-link")
                 + "\" style=\"color:#7A6020;font-weight:bold;\">vitorra.org/products/fuel-eco-tech/buy</a></p>", py=8, align="center"),
            text(signoff(["Ssekukkulu Ennungi, and a prosperous New Year.", "Tuli wamu,", "<b>The Vitorra team</b>"]), py=18),
        ]},
    }


def company_signoff():
    return (
        "<p style=\"margin:0 0 4px;\">Kind regards,</p>"
        f'<p style="margin:0;"><b style="font-family:{SERIF};font-size:17px;color:{INK};">The Vitorra team</b><br>'
        f'Vitorra Holdings Limited &middot; Fuel Eco Tech, fitted in Kampala<br>'
        f'<a href="{TEL}" style="color:{GOLD_DARK};text-decoration:none;">0740 026 294</a> &middot; '
        f'<a href="mailto:support@vitorra.org" style="color:{GOLD_DARK};text-decoration:none;">support@vitorra.org</a></p>'
    )


def fleet(n, send, subject, preheader, paras, replies, festive=False):
    body = "".join(f"<p>{p}</p>" for p in paras)
    blocks = [logo()]
    if festive:
        blocks.append(strip("xmas-formal.png", "Compliments of the season"))
    blocks += [
        text(body, py=16),
        text(eyebrow("ONE TAP TO REPLY"), py=4),
        text(quick_replies(replies), py=6, px=28),
        text(note("Each button opens an email to us, ready to send. Or simply reply to this one."), py=4),
        divider(),
        text(company_signoff(), py=12),
        spacer(10),
    ]
    return {
        "name": f"Xmas fleet {n} of 3 ({send})",
        "product": "FET",
        "subject": subject,
        "preheader": preheader,
        "design": {"settings": {"canvas": "#F2F2F2", "background": "#FFFFFF", "font": "arial"}, "blocks": blocks},
    }


def fleets():
    assess = utm("/enquire?sector=FET", "fleet")
    return [
        fleet(1, "send Thu 11 Dec", "{name}: a free fuel check for your fleet before the new year",
              "We come to you, look at your vehicles, and show you what you could save.",
              ["Dear {name},",
               "Greetings from Vitorra Holdings Limited, and compliments of the season. We hope this finds you and the team well.",
               "Many fleets slow down a bit over Christmas, which makes it a good time to look at fuel costs before the 2027 budget is set.",
               "We fit Fuel Eco Tech, a device on the fuel line that helps the engine burn fuel more completely. In a test by CTI GmbH in Germany, a VW T5 van used 13.9% less fuel over months of normal work. "
               "We do not promise that figure for every vehicle, which is why we start by measuring yours.",
               "We are offering a <b>free on-site fuel assessment</b>: our team comes to you, looks at your vehicles and how they are used, then tells you which device fits and what the saving could be. "
               "If you would like to see it on your own roads first, we can fit <b>one vehicle on trial</b>.",
               f"Kindly let us know a convenient day in the next two weeks, or <a href=\"{assess}\" style=\"color:#7A6020;font-weight:bold;\">book the assessment here</a>."],
              [("Yes, visit us", "Fuel assessment: yes, please visit us", True), ("Call me first", "Fuel assessment: please call me first", False), ("Not now", "Fuel assessment: not now, thank you", False)], festive=True),
        fleet(2, "send Wed 17 Dec, only to those who have not replied", "Re: a free fuel check for your fleet",
              "One vehicle on trial, measured on your own routes.",
              ["Dear {name},",
               "We are following up on our note from last week, in case it got buried in the end-of-year emails.",
               "The quickest way to know whether Fuel Eco Tech pays for itself on your fleet is to try it on one vehicle. "
               "We fit it, set up a simple fuel log with your driver, and you compare the litres before and after on your own routes. The device remains our stock until you decide.",
               "Is there one vehicle you would be comfortable starting with? A reply with a good day for us to come is all we need."],
              [("Yes, let us try one", "Fuel Eco Tech trial: yes, let us try one vehicle", True), ("Call me first", "Fuel Eco Tech trial: please call me first", False), ("Not now", "Fuel Eco Tech trial: not now, thank you", False)], festive=True),
        fleet(3, "send Mon 5 Jan, only to those who have not replied", "Fuel costs for 2027",
              "Our last note on this: the free assessment stands whenever you are ready.",
              ["Dear {name},",
               "Happy New Year from all of us at Vitorra. This is our last note on this, so we shall keep it short.",
               "If fuel is one of your bigger costs this year, our free assessment and one-vehicle trial are open whenever it suits you. For larger fleets we can also spread the cost in instalments.",
               "If now is not the right time, no reply is needed and we shall not follow up again."],
              [("Let us talk", "Fuel costs 2027: let us talk", True), ("Maybe later", "Fuel costs 2027: maybe later in the year", False)]),
    ]


campaigns = [email_battery(), email_fuel(), email_lastdate(), email_parts(), email_referral(), *fleets()]
for c in campaigns:
    assert len(c["design"]["blocks"]) <= 60, c["name"]
    c["replaces"] = list(range(34, 42))
out = ROOT + "/marketing/drafts/2026-12-10-xmas-upcountry-v2.json"
json.dump({"campaigns": campaigns}, open(out, "w"), indent=1, ensure_ascii=False)
print("wrote", out, len(campaigns), "campaigns")
