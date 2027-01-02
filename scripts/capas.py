"""Capas ilustradas no padrão dos outros jogos: fundo facetado numa cor, objetos grandes em creme e preto
com sombra dura, riscos âmbar e brilhos. Uso: python scripts/capas.py (precisa de playwright, Pillow e Chrome).
Jogo novo: escreva uma função com os objetos e acrescente em CAPAS."""
import colorsys, io, math, random, sys
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

W, H = 768, 512
CREME, PRETO, AMBAR, SOMBRA = '#fbebd3', '#14101c', '#ffb71c', 'rgba(8,6,14,.55)'
PASTA = Path(__file__).resolve().parent.parent / 'src' / 'assets' / 'role'


def tom(cor, luz):
    r, g, b = (int(cor[i:i + 2], 16) / 255 for i in (1, 3, 5))
    h, l, s = colorsys.rgb_to_hls(r, g, b)
    return '#%02x%02x%02x' % tuple(round(255 * v) for v in colorsys.hls_to_rgb(h, max(0, min(1, l * luz)), s))


def fundo(cor, semente):
    s = random.Random(semente)
    nx, ny = 6, 4
    pts = [[(i * W / nx + (s.uniform(-48, 48) if 0 < i < nx else 0), j * H / ny + (s.uniform(-48, 48) if 0 < j < ny else 0)) for i in range(nx + 1)] for j in range(ny + 1)]
    out = [f'<rect width="{W}" height="{H}" fill="{cor}"/>']
    for j in range(ny):
        for i in range(nx):
            a, b, c, d = pts[j][i], pts[j][i + 1], pts[j + 1][i + 1], pts[j + 1][i]
            for tri in ((a, b, c), (a, c, d)) if s.random() < .5 else ((a, b, d), (b, c, d)):
                x = sum(p[0] for p in tri) / 3 / W - .5
                y = sum(p[1] for p in tri) / 3 / H - .5
                luz = 1.18 - 1.05 * math.hypot(x, y) + s.uniform(-.2, .2)  # centro claro, bordas fundas
                f = tom(cor, luz)
                out.append(f'<path d="M{tri[0][0]:.0f} {tri[0][1]:.0f}L{tri[1][0]:.0f} {tri[1][1]:.0f}L{tri[2][0]:.0f} {tri[2][1]:.0f}Z" fill="{f}" stroke="{f}"/>')
    return ''.join(out)


def sombra(forma, dx=14, dy=16):
    return f'<g transform="translate({dx} {dy})" style="filter:brightness(0);opacity:.45">{forma}</g>{forma}'


def riscos(x, y, ang):
    return f'<g transform="translate({x} {y}) rotate({ang})" stroke="{AMBAR}" stroke-width="11" stroke-linecap="round"><path d="M0-38V-8M30-26 16 2M-30-26-16 2"/></g>'


def brilho(x, y, r, cor=CREME):
    return f'<path d="M{x} {y - r}Q{x + r * .16} {y - r * .16} {x + r} {y}Q{x + r * .16} {y + r * .16} {x} {y + r}Q{x - r * .16} {y + r * .16} {x - r} {y}Q{x - r * .16} {y - r * .16} {x} {y - r}Z" fill="{cor}"/>'


def carta(x, y, ang, dentro, escura=False):
    base = f'<rect x="-78" y="-115" width="156" height="230" rx="18" fill="{PRETO if escura else CREME}" stroke="{AMBAR if escura else "#e3cfae"}" stroke-width="6"/>'
    return f'<g transform="translate({x} {y}) rotate({ang})">{sombra(base, 10, 14)}{dentro}</g>'


def mentira():
    letra = lambda t, cor: f'<text y="34" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="104" fill="{cor}">{t}</text><text x="-52" y="-72" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="34" fill="{cor}">{t}</text>'
    verso = f'<path d="M0-52 44 0 0 52-44 0Z" fill="none" stroke="{AMBAR}" stroke-width="9"/>' + brilho(0, 0, 24, AMBAR)
    cartas = carta(170, 300, -24, verso, True) + carta(262, 262, -7, letra('K', PRETO)) + carta(356, 270, 12, verso, True)
    tambor = f'<circle r="142" fill="{PRETO}"/>'
    furos = ''
    for i in range(6):
        a = math.radians(-90 + i * 60)
        x, y = 86 * math.cos(a), 86 * math.sin(a)
        furos += f'<circle cx="{x:.0f}" cy="{y:.0f}" r="34" fill="{CREME}"/><circle cx="{x:.0f}" cy="{y:.0f}" r="24" fill="{AMBAR if i == 1 else "#2b2436"}"/>'
        if i == 1: furos += f'<circle cx="{x:.0f}" cy="{y:.0f}" r="10" fill="#c9771a"/>'
    roleta = f'<g transform="translate(552 258) rotate(-9)">{sombra(tambor)}<circle r="142" fill="none" stroke="{CREME}" stroke-width="12"/>{furos}<circle r="20" fill="{CREME}"/></g>'
    return cartas + roleta + riscos(108, 130, -42) + riscos(676, 100, 42) + brilho(420, 82, 26) + brilho(700, 430, 18, AMBAR) + brilho(70, 452, 14)


def moeda(x, y, r=34):
    return sombra(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{AMBAR}"/><circle cx="{x}" cy="{y}" r="{r * .68:.0f}" fill="none" stroke="#c77f0c" stroke-width="6"/>', 8, 10)


def party():
    casas = ''
    cores = ['#38c6f4', '#ff5a5f', CREME, '#6fd66f', AMBAR, '#ff6fc0', '#38c6f4']
    for i, c in enumerate(cores):
        x = 60 + i * 108
        y = 430 - 52 * math.sin(math.pi * i / 6)
        casas += f'<ellipse cx="{x}" cy="{y + 12:.0f}" rx="46" ry="24" fill="{PRETO}"/><ellipse cx="{x}" cy="{y:.0f}" rx="46" ry="24" fill="{c}" stroke="{CREME}" stroke-width="5"/>'
    trilho = f'<path d="M-20 470Q384 330 790 470" fill="none" stroke="{PRETO}" stroke-opacity=".55" stroke-width="96"/>'
    face = lambda pts, cor: f'<path d="{pts}" fill="{cor}" stroke="{PRETO}" stroke-width="6" stroke-linejoin="round"/>'
    bola = lambda x, y: f'<ellipse cx="{x}" cy="{y}" rx="13" ry="13" fill="{PRETO}"/>'
    dado = face('M120 170 210 118 296 160 208 214Z', '#fff7e8') + face('M120 170 208 214 208 318 120 272Z', CREME) + face('M208 214 296 160 296 262 208 318Z', '#dcc7a4') \
        + bola(174, 161) + bola(240, 168) + bola(147, 207) + bola(181, 262) + bola(236, 232) + bola(253, 240) + bola(270, 210)
    taca = f'<g transform="translate(508 100)"><path d="M10 22h156v40c0 62-34 104-78 104S10 124 10 62Z" fill="{AMBAR}"/><path d="M10 40H-30c0 48 24 72 58 72M166 40h40c0 48-24 72-58 72" fill="none" stroke="{AMBAR}" stroke-width="18"/><path d="M72 160h32v52H72z" fill="#d99312"/><path d="M36 212h104l14 40H22Z" fill="{PRETO}"/><path d="M88 52 101 82l32 3-24 21 7 32-28-17-28 17 7-32-24-21 32-3Z" fill="{CREME}"/></g>'
    return trilho + casas + sombra(dado) + sombra(taca) + moeda(372, 132) + moeda(420, 232, 28) + moeda(352, 300, 22) + riscos(100, 112, -42) + riscos(700, 112, 42) + brilho(356, 62, 24) + brilho(716, 300, 20, AMBAR) + brilho(56, 340, 16)


def kart():
    vento = f'<g stroke="{CREME}" stroke-linecap="round" stroke-width="14" opacity=".9"><path d="M30 190h150M62 252h96M22 318h118"/></g>'
    chama = f'<path d="M196 300 40 340l86 12-70 46 150-30Z" fill="{AMBAR}"/><path d="M204 318 104 346l66 6-30 26 76-18Z" fill="{CREME}"/>'
    roda = lambda x, y, r: sombra(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{PRETO}"/><circle cx="{x}" cy="{y}" r="{r * .52:.0f}" fill="{CREME}"/><circle cx="{x}" cy="{y}" r="{r * .18:.0f}" fill="{PRETO}"/>', 10, 12)
    corpo = f'<path d="M190 356 214 296l90-10 44-56h84l18 72 120 16 82 40-12 34H200Z" fill="{CREME}" stroke="{PRETO}" stroke-width="10" stroke-linejoin="round"/><path d="M214 296l90-10 20 66-134 4Z" fill="#dcc7a4"/><path d="M462 306l108 14 82 40-178-6Z" fill="#ff4d5e"/>'
    piloto = f'<path d="M356 262c-6-40 12-60 50-60l30 100h-78Z" fill="{PRETO}"/><circle cx="396" cy="170" r="66" fill="{AMBAR}" stroke="{PRETO}" stroke-width="10"/><path d="M402 148h62l-6 42h-52c-16 0-22-42-4-42Z" fill="{PRETO}"/><path d="M414 158h34" stroke="{CREME}" stroke-width="8" stroke-linecap="round"/><path d="M336 150q26-44 78-42" fill="none" stroke="{CREME}" stroke-width="12" stroke-linecap="round"/><path d="M430 258l62 26" stroke="{PRETO}" stroke-width="22" stroke-linecap="round"/><circle cx="502" cy="282" r="26" fill="none" stroke="{PRETO}" stroke-width="12"/>'
    xadrez = ''.join(f'<rect x="{c * 34}" y="{l * 30}" width="34" height="30" fill="{PRETO if (c + l) % 2 else CREME}"/>' for c in range(5) for l in range(3))
    bandeira = f'<g transform="translate(548 70) rotate(9)"><path d="M-8-10v200" stroke="{PRETO}" stroke-width="14" stroke-linecap="round"/>{xadrez}</g>'
    chao = f'<path d="M-10 452 778 428V522H-10Z" fill="{PRETO}" opacity=".7"/><path d="M60 482h90M250 476h90M440 470h90M630 464h90" stroke="{CREME}" stroke-width="10" stroke-linecap="round"/>'
    return chao + sombra(bandeira) + vento + chama + sombra(piloto + corpo) + roda(268, 382, 76) + roda(590, 380, 70) + riscos(262, 112, -40) + riscos(700, 268, 60) + brilho(120, 90, 28) + brilho(730, 60, 16, AMBAR)


CAPAS = {'mentira': ('#11707f', 7, mentira), 'party': ('#1d46ad', 11, party), 'kart': ('#c4297f', 5, kart)}

if __name__ == '__main__':
    with sync_playwright() as p:
        nav = p.chromium.launch(channel='chrome')
        pag = nav.new_page(viewport={'width': W, 'height': H})
        for nome in sys.argv[1:] or CAPAS:
            cor, semente, desenho = CAPAS[nome]
            pag.set_content(f'<body style="margin:0"><svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}" style="display:block">{fundo(cor, semente)}{desenho()}</svg></body>')
            Image.open(io.BytesIO(pag.screenshot())).convert('RGB').save(PASTA / f'capa-{nome}.webp', quality=86, method=6)
            print('capa', nome)
        nav.close()
