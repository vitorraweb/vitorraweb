import { VARTA_MODELS, type VartaSeriesId } from "@/lib/varta-range";
import { PAY_METHODS } from "@/lib/config";

/* Wording for the Varta page. Every product statement below comes from Varta's
   own Automotive catalogue (supplied by the distributor, December 2026) and is
   attributed to it. Nothing about price, stock, delivery time or warranty is
   stated: those are agreed in a quote. English only for the first review. */

export interface VartaSeries { id: VartaSeriesId; name: string; tag: string; body: string }

export const VARTA_SERIES: VartaSeries[] = [
  { id: "silver", name: "Silver Dynamic", tag: "Petrol and diesel cars with high power needs", body: "For cars with high power needs that do not have Start-Stop. Varta describes it as supreme starting power for the toughest demands." },
  { id: "blue", name: "Blue Dynamic", tag: "Everyday family cars", body: "For more moderate energy demands. Varta describes it as a safe, long-lasting battery for a family vehicle." },
  { id: "black", name: "Black Dynamic", tag: "Older cars, good value", body: "Proven technology at good value. Varta suggests it for cars built before the year 2000." },
  { id: "efb", name: "Blue Dynamic EFB", tag: "Entry-level Start-Stop cars", body: "An enhanced flooded battery for entry-level Start-Stop systems. Varta quotes twice the cycle life of a conventional battery." },
  { id: "agm", name: "Silver Dynamic AGM", tag: "Start-Stop, hybrid and electric cars", body: "For well-equipped Start-Stop cars and for the 12-volt system of hybrid and electric vehicles. Varta quotes three times the cycle life of a conventional battery." },
  { id: "heavy", name: "Heavy duty", tag: "Larger, higher-capacity batteries", body: "Higher-capacity batteries up to " + Math.max(...VARTA_MODELS.filter((m) => m.series === "heavy").map((m) => m.ah)) + " Ah. Tell us the vehicle and we will confirm the right model." },
  { id: "pro", name: "Professional", tag: "Specialty starter and dual-purpose", body: "Specialty starter and dual-purpose batteries. Tell us the use and we will confirm the right model." },
];

const ah = VARTA_MODELS.map((m) => m.ah);
export const VARTA_FACTS = {
  models: VARTA_MODELS.length,
  minAh: Math.min(...ah),
  maxAh: Math.max(...ah),
  series: VARTA_SERIES.length,
};

export const VARTA_FITTING_RULES = [
  "An AGM battery must be replaced with another AGM. Fitting a conventional or EFB battery in its place shortens the life, affects Start-Stop and comfort functions and can put the warranty at risk (Varta catalogue).",
  "An EFB battery can be replaced with another EFB, or upgraded to an AGM (Varta catalogue).",
];

export const VARTA_FAQ = [
  { q: "What does a Varta battery cost?", a: "Where a price is shown, that is the price for one battery, VAT included, collected from our office at Padre Pio House, Lumumba Avenue, Kampala. You can pay online. We import each battery to order, so it is usually ready 1–2 weeks after you pay. For other models, larger quantities or trade terms, send your list and we reply with a written quote." },
  { q: "How do I know which battery fits my vehicle?", a: "Match the case code and size on your old battery, or tell us the make, model, year and whether it has Start-Stop. We confirm the right type before you collect." },
  { q: "How do I pay?", a: `Online, with ${PAY_METHODS}, on Flutterwave's secure payment page. You get an emailed receipt and an order number.` },
  { q: "How do I get my batteries?", a: "We import your batteries to order. They are usually ready 1–2 weeks after you pay, and we call you when they arrive so you can collect them from our office at Padre Pio House, Lumumba Avenue, Kampala. If you need delivery, we tell you the delivery price first; it is charged separately." },
  { q: "Do you supply garages, fleets and dealers?", a: "Yes. Businesses buying in volume should request a quote for trade prices." },
];
