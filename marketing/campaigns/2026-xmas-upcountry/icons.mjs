import { createRequire } from "module";
const FE = "/Users/iamjohnseyi/dev/vitorraweb 2/frontend";
const require = createRequire(FE + "/package.json");
const sharp = require("sharp");
const OUT = FE + "/public/email/xmas/icons/";
const ICON_DIR = FE + "/node_modules/lucide-react/dist/esm/icons/";
const styles = {
  gold: { bg: "#F4EEDF", fg: "#7A6020" },
  dark: { bg: "#2A2A2A", fg: "#D4C49A" },
  wa:   { bg: "#25D366", fg: "#FFFFFF" },
  ink:  { bg: "#1E1E1E", fg: "#FFFFFF" },
};
const want = {
  gold: ["car-front","bus","truck","car-taxi-front","battery-warning","lightbulb","clock","calendar-check","smartphone","wrench","gift","users","hand-coins","fuel","route","map-pin","shield-check","handshake","store","wallet","gauge","circle-check","phone","message-circle"],
  dark: ["car-front","bus","truck","fuel","wallet","calendar-check","wrench","gift"],
  wa: ["message-circle"],
  ink: ["phone"],
};
const attrs = (o) => Object.entries(o).filter(([k]) => k !== "key").map(([k, v]) => `${k}="${v}"`).join(" ");
for (const [style, names] of Object.entries(want)) {
  const { bg, fg } = styles[style];
  for (const n of names) {
    const { __iconNode } = await import(ICON_DIR + n + ".mjs");
    const inner = __iconNode.map(([tag, a]) => `<${tag} ${attrs(a)}/>`).join("");
    // 56px badge drawn at 3x: a filled circle with the 24px icon centred at 26px.
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="168" height="168" viewBox="0 0 56 56">
      <circle cx="28" cy="28" r="28" fill="${bg}"/>
      <g transform="translate(15 15) scale(1.0833)" fill="none" stroke="${fg}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${inner}</g></svg>`;
    await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toFile(`${OUT}${n}-${style}.png`);
  }
}
console.log("done");
