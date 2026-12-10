// Christmas decorations for the campaign emails: fairy lights over the hero
// banners, a "Ssekukkulu Ennungi" bunting strip, a formal season's-greetings
// strip, a gold star divider, and red/green festive icon badges.
//   node marketing/campaigns/2026-xmas-upcountry/festive.mjs   (run from the repo root)
import { createRequire } from "module";
import path from "path";
import { fileURLToPath } from "url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const FE = ROOT + "/frontend";
const require = createRequire(FE + "/package.json");
const sharp = require("sharp");
const OUT = FE + "/public/email/xmas/";
const ICON_DIR = FE + "/node_modules/lucide-react/dist/esm/icons/";

const RED = "#C62828", GOLD = "#E6C65C", GREEN = "#2E7D32", WARM = "#FFF1CC", PINE = "#14382B";
const star = (cx, cy, r, fill, rot = 0) => {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = (Math.PI / 5) * i - Math.PI / 2 + rot;
    const rr = i % 2 ? r * 0.45 : r;
    pts.push(`${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`);
  }
  return `<polygon points="${pts.join(" ")}" fill="${fill}"/>`;
};
const glowDefs = `<defs>${[RED, GOLD, GREEN, WARM].map((c, i) => `<radialGradient id="g${i}"><stop offset="0" stop-color="${c}" stop-opacity="0.85"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`).join("")}</defs>`;

// Fairy lights: a sagging wire with bulbs that hang from it, plus gold stars.
function lights(w, h) {
  const colours = [RED, GOLD, GREEN, WARM];
  let wire = "", bulbs = "";
  const swags = 3, seg = w / swags;
  for (let s = 0; s < swags; s++) {
    const x0 = s * seg, x1 = x0 + seg, sag = 70;
    wire += `<path d="M${x0},14 Q${x0 + seg / 2},${14 + sag * 2} ${x1},14" stroke="#2B2B2B" stroke-width="3" fill="none"/>`;
    for (let k = 1; k <= 6; k++) {
      const t = k / 7;
      const x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * (x0 + seg / 2) + t * t * x1;
      const y = (1 - t) * (1 - t) * 14 + 2 * (1 - t) * t * (14 + sag * 2) + t * t * 14;
      const ci = (s * 6 + k) % 4;
      bulbs += `<circle cx="${x}" cy="${y + 24}" r="30" fill="url(#g${ci})"/>`
        + `<rect x="${x - 5}" y="${y + 2}" width="10" height="9" rx="2" fill="#3A3A3A"/>`
        + `<ellipse cx="${x}" cy="${y + 24}" rx="9" ry="14" fill="${colours[ci]}"/>`
        + `<ellipse cx="${x - 3}" cy="${y + 19}" rx="2.5" ry="5" fill="#FFFFFF" opacity="0.6"/>`;
    }
  }
  const stars = star(w - 120, 210, 22, GOLD, 0.2) + star(w - 70, 260, 12, GOLD, 0.5) + star(w - 175, 270, 9, WARM, 0.1) + star(w - 90, 330, 7, GOLD, 0.3);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${glowDefs}${wire}${bulbs}${stars}</svg>`;
}

// Bunting strip in pine green with the Luganda greeting.
function strip(w, h, title, sub) {
  const flags = [RED, GOLD, WARM, GREEN];
  let bunting = `<path d="M0,6 Q${w / 2},40 ${w},6" stroke="${GOLD}" stroke-width="2" fill="none"/>`;
  const n = 22;
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * (w / n), t = (i + 0.5) / n;
    const y = (1 - t) * (1 - t) * 6 + 2 * (1 - t) * t * 40 + t * t * 6;
    bunting += `<polygon points="${x - 18},${y} ${x + 18},${y} ${x},${y + 34}" fill="${flags[i % 4]}"/>`;
  }
  const deco = star(90, h - 52, 16, GOLD, 0.2) + star(130, h - 34, 8, WARM) + star(w - 90, h - 52, 16, GOLD, 0.5) + star(w - 130, h - 34, 8, WARM);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="${PINE}"/>${bunting}${deco}
    <text x="${w / 2}" y="${h - 62}" text-anchor="middle" font-family="Georgia" font-weight="bold" font-size="46" letter-spacing="3" fill="${GOLD}">${title}</text>
    <text x="${w / 2}" y="${h - 24}" text-anchor="middle" font-family="Arial" font-size="24" letter-spacing="1" fill="${WARM}">${sub}</text></svg>`;
}

// A quieter strip for business letters.
function formal(w, h) {
  const deco = star(w / 2 - 270, h / 2, 10, GOLD) + star(w / 2 + 270, h / 2, 10, GOLD)
    + `<line x1="60" y1="${h / 2}" x2="${w / 2 - 295}" y2="${h / 2}" stroke="${GOLD}" stroke-width="1.5"/>`
    + `<line x1="${w / 2 + 295}" y1="${h / 2}" x2="${w - 60}" y2="${h / 2}" stroke="${GOLD}" stroke-width="1.5"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="#1E1E1E"/>${deco}
    <text x="${w / 2}" y="${h / 2 + 12}" text-anchor="middle" font-family="Georgia" font-style="italic" font-size="34" fill="${GOLD}">Compliments of the season</text></svg>`;
}

function divider(w, h) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
    <line x1="40" y1="${h / 2}" x2="${w / 2 - 60}" y2="${h / 2}" stroke="#C5B27A" stroke-width="2"/>
    <line x1="${w / 2 + 60}" y1="${h / 2}" x2="${w - 40}" y2="${h / 2}" stroke="#C5B27A" stroke-width="2"/>
    ${star(w / 2, h / 2, 20, "#C5B27A", 0)}${star(w / 2 - 40, h / 2, 8, RED)}${star(w / 2 + 40, h / 2, 8, GREEN)}</svg>`;
}

await sharp(Buffer.from(lights(1200, 640))).png().toFile(OUT + "_lights.png");
await sharp(Buffer.from(strip(1200, 190, "SSEKUKKULU ENNUNGI!", "Merry Christmas from all of us at Vitorra"))).png({ compressionLevel: 9 }).toFile(OUT + "xmas-strip.png");
await sharp(Buffer.from(strip(1200, 190, "WEBALE NNYO!", "Thank you, and Merry Christmas from Vitorra"))).png({ compressionLevel: 9 }).toFile(OUT + "xmas-strip-thanks.png");
await sharp(Buffer.from(formal(1200, 96))).png({ compressionLevel: 9 }).toFile(OUT + "xmas-formal.png");
await sharp(Buffer.from(divider(1200, 60))).png({ compressionLevel: 9 }).toFile(OUT + "xmas-divider.png");

// Festive icon badges.
const attrs = (o) => Object.entries(o).filter(([k]) => k !== "key").map(([k, v]) => `${k}="${v}"`).join(" ");
const styles = { red: ["#FBE7E5", RED], green: ["#E3F1E4", GREEN], pine: [PINE, GOLD] };
const want = { red: ["gift", "star"], green: ["tree-pine", "party-popper"], pine: ["gift", "sparkles", "tree-pine"] };
for (const [style, names] of Object.entries(want)) {
  const [bg, fg] = styles[style];
  for (const n of names) {
    const { __iconNode } = await import(ICON_DIR + n + ".mjs");
    const inner = __iconNode.map(([tag, a]) => `<${tag} ${attrs(a)}/>`).join("");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="168" height="168" viewBox="0 0 56 56"><circle cx="28" cy="28" r="28" fill="${bg}"/>
      <g transform="translate(15 15) scale(1.0833)" fill="none" stroke="${fg}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${inner}</g></svg>`;
    await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toFile(`${OUT}icons/${n}-${style}.png`);
  }
}
console.log("festive graphics done");
