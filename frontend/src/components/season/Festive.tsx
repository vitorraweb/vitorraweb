import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { Container } from "@/components/system";
import { TiltCard } from "@/components/motion/TiltCard";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import { formatUgx } from "@/lib/fet-pricing";
import { SEASON_PHOTOS } from "@/lib/season";
import { SeasonBar, type SeasonOffer } from "@/components/season/SeasonBar";
import { RoadStory, type RoadStop } from "@/components/season/RoadStory";

/* ─── Christmas on the shop front (lib/season decides when) ───────────────────
   The site's own language stays in charge: paper cards with 28px corners,
   gold labels, black pill buttons, photos with the house grade, TiltCard
   for the one object worth touching. The season adds a slim ink bar with
   tiny lights, fairy lights over the hero, an interactive road for the
   trip home and a gift for the referral. Every offer is a real one
   (planning/12); no countdowns, no invented stock. Decorative motion is CSS
   and stops under reduced motion (globals.css "Christmas").                 */

const BULB_COLOURS = ["#C62828", "#E6C65C", "#2E7D32", "#FFF1CC"];

/** A string of fairy lights in three swags, for the top of a hero. Decorative. */
export function FairyLights({ className = "" }: { className?: string }) {
  const swags = 3, perSwag = 8, w = 1200, sag = 34;
  const bulbs: { x: number; y: number; c: string; d: number }[] = [];
  for (let s = 0; s < swags; s++) {
    const x0 = (s * w) / swags, x1 = ((s + 1) * w) / swags, xm = (x0 + x1) / 2;
    for (let k = 1; k <= perSwag; k++) {
      const t = k / (perSwag + 1);
      const x = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * xm + t * t * x1;
      const y = (1 - t) ** 2 * 6 + 2 * (1 - t) * t * (6 + sag * 2) + t * t * 6;
      const i = s * perSwag + k;
      bulbs.push({ x, y, c: BULB_COLOURS[i % 4], d: ((i * 37) % 23) / 10 });
    }
  }
  return (
    <svg aria-hidden="true" viewBox={`0 0 ${w} 110`} preserveAspectRatio="xMidYMin slice" className={`pointer-events-none h-[72px] w-full sm:h-[88px] ${className}`}>
      {Array.from({ length: swags }, (_, s) => {
        const x0 = (s * w) / swags, x1 = ((s + 1) * w) / swags;
        return <path key={s} d={`M${x0},6 Q${(x0 + x1) / 2},${6 + sag * 2} ${x1},6`} stroke="#3A3A35" strokeWidth="2" fill="none" />;
      })}
      {bulbs.map((b, i) => (
        <g key={i}>
          <circle cx={b.x} cy={b.y + 15} r="11" fill={b.c} className="xmas-glow" style={{ animationDelay: `${b.d}s`, filter: "blur(3px)" }} />
          <rect x={b.x - 3} y={b.y} width="6" height="5" rx="1" fill="#46463F" />
          <ellipse cx={b.x} cy={b.y + 14} rx="5" ry="8" fill={b.c} className="xmas-bulb" style={{ animationDelay: `${b.d}s` }} />
          <ellipse cx={b.x - 1.8} cy={b.y + 11} rx="1.3" ry="2.6" fill="#FFFFFF" opacity="0.6" />
        </g>
      ))}
    </svg>
  );
}

/** The season bar under the header: short offers, one at a time. */
export function FestiveRibbon({ deposit, months, varta }: { deposit: number; months: number; varta: boolean }) {
  const offers: SeasonOffer[] = [
    ...(deposit > 0 && months > 0 ? [{ label: `Fuel Eco Tech: ${formatUgx(deposit)} today`, href: "/products/fuel-eco-tech/buy" }] : []),
    ...(varta ? [{ label: "Batteries: order early", href: "/products/varta-batteries#varta-finder" }] : []),
    { label: "Give 100k, get 100k", href: "/products/fuel-eco-tech/buy" },
  ];
  return <SeasonBar offers={offers} />;
}

/** "From the taxi park to jjajja's gate": the trip home, four stops on one road. */
export function ChristmasRoad({ deposit, months, varta }: { deposit: number; months: number; varta: boolean }) {
  const P = SEASON_PHOTOS;
  const stops: RoadStop[] = [
    {
      kicker: "Leaving Kampala", title: "The jam starts before Natete.",
      body: "Stop-and-go traffic is where fuel disappears. Fuel Eco Tech helps the engine burn it more completely.",
      cta: "Use less fuel", href: "/products/fuel-eco-tech/buy", image: { src: P.taxiPark.src, alt: P.taxiPark.alt },
    },
    {
      kicker: "The long road", title: "Masaka side, Mbale side, Gulu side.",
      body: "Put in what you spend on fuel in a month and see what the trip costs you, and what you could keep.",
      cta: "Work out my saving", href: "/products/fuel-eco-tech#fet-calculator", image: { src: P.mabira.src, alt: P.mabira.alt },
    },
    varta
      ? {
          kicker: "The photo stop", title: "Smile at the Equator. Then start the car.",
          body: "A tired battery gives up on a cold village morning. Order a genuine Varta early: we import it for you in 1–2 weeks.",
          cta: "Find my battery", href: "/products/varta-batteries#varta-finder", image: { src: P.equator.src, alt: P.equator.alt },
        }
      : {
          kicker: "The photo stop", title: "Smile at the Equator.",
          body: "Every trip west stops here for the picture. Fewer stops at the pump make it a better day.",
          cta: "See the prices", href: "/products/fuel-eco-tech/buy", image: { src: P.equator.src, alt: P.equator.alt },
        },
    {
      kicker: "Back in January", title: "School fees, rent, and the jam again.",
      body: deposit > 0 && months > 0
        ? `Fit Fuel Eco Tech now with ${formatUgx(deposit)} and pay the rest over ${months} months, with no extra charge.`
        : "Fit Fuel Eco Tech before the new year's driving starts, and use less fuel on every trip.",
      cta: "See the monthly price", href: "/products/fuel-eco-tech/buy", image: { src: P.kampalaEvening.src, alt: P.kampalaEvening.alt },
    },
  ];

  const credits = Object.values(P).map((p) => ({ author: p.author, licence: p.licence, licenceUrl: "licenceUrl" in p ? p.licenceUrl : undefined, source: p.source }));

  return (
    <section aria-labelledby="xmas-road" className="pb-16 sm:pb-24">
      <Container>
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="t-label text-gold-ink">Ssekukkulu on the road</p>
            <h2 id="xmas-road" className="t-h2 mt-3 max-w-[40rem] text-ink">From the taxi park to jjajja&apos;s gate.</h2>
          </div>
          <p className="t-body max-w-[26rem] text-ink-soft">Tap a stop on the road. Four moments on the drive home, and how we make each one easier.</p>
        </div>
        <RoadStory stops={stops} credits={credits} />
      </Container>
    </section>
  );
}

/** A gift: the device on a deep pine stage, a gold tag, soft lights. Decorative. */
function GiftVisual() {
  const bokeh = [
    { l: "12%", t: "18%", s: 90, c: "rgba(230,198,92,0.35)", d: "0s" },
    { l: "72%", t: "10%", s: 60, c: "rgba(198,40,40,0.30)", d: "1.2s" },
    { l: "80%", t: "62%", s: 110, c: "rgba(230,198,92,0.22)", d: "2.1s" },
    { l: "8%", t: "70%", s: 70, c: "rgba(46,125,50,0.35)", d: "0.6s" },
    { l: "48%", t: "78%", s: 46, c: "rgba(243,241,236,0.25)", d: "1.7s" },
  ];
  return (
    <div className="aspect-square w-full">
    <TiltCard className="rounded-[24px]">
      <div className="relative h-full overflow-hidden rounded-[24px] bg-[radial-gradient(90%_90%_at_50%_35%,#24573F_0%,#14382B_55%,#0B1F17_100%)] ring-1 ring-gold/20">
        {bokeh.map((b, i) => (
          <span key={i} aria-hidden="true" className="xmas-float absolute rounded-full blur-xl" style={{ left: b.l, top: b.t, width: b.s, height: b.s, background: b.c, animationDelay: b.d }} />
        ))}
        <div className="absolute inset-0 grid place-items-center">
          <div className="relative h-[76%] w-[34%] -translate-x-[30%]">
            <Image src="/products/fet/packshot.png" alt="Fuel Eco Tech" fill sizes="(min-width: 1024px) 160px, 40vw" className="object-contain drop-shadow-[0_24px_30px_rgba(0,0,0,0.45)]" />
          </div>
        </div>
        {/* The tag, hanging from a thread. */}
        <div aria-hidden="true" className="xmas-swing absolute right-[7%] top-[30%] origin-top">
          <span className="mx-auto block h-10 w-px bg-gold/70" />
          <span className="block rounded-[10px] bg-gold px-3.5 py-2 text-center text-ink shadow-[0_10px_24px_rgba(0,0,0,0.35)]">
            <span className="block text-[10px] font-bold uppercase tracking-[0.14em]">For each of you</span>
            <span className="block font-serif text-lg font-semibold leading-tight">UGX 100,000</span>
          </span>
        </div>
      </div>
    </TiltCard>
    </div>
  );
}

/** "Christmas at Vitorra": the referral as a gift, and the fleet offer. */
export function FestiveOffers({ whatsappShare }: { whatsappShare: string }) {
  return (
    <section aria-labelledby="xmas-offers" className="pb-16 sm:pb-24">
      <Container>
        <div className="grid gap-4 sm:gap-5 lg:grid-cols-3">
          <div className="relative isolate overflow-hidden rounded-[28px] bg-ink text-ink-fg lg:col-span-2">
            <div aria-hidden="true" className="absolute inset-x-0 top-0 h-px bg-[linear-gradient(90deg,transparent,rgba(230,198,92,0.6),transparent)]" />
            <div className="grid items-center gap-8 p-7 sm:grid-cols-2 sm:p-10">
              <div>
                <p className="t-label text-gold">Christmas at Vitorra</p>
                <h2 id="xmas-offers" className="t-h2 mt-3 text-ink-fg">Give UGX 100,000. Get UGX 100,000.</h2>
                <p className="t-body mt-4 text-ink-fg-muted">
                  Send a friend our way. They save UGX 100,000 at fitting. You get UGX 100,000 credit or a free service once theirs is fitted and paid.
                </p>
                <a href={whatsappShare} target="_blank" rel="noopener noreferrer" className="q-btn mt-7 min-h-12 bg-gold px-6 text-ink hover:bg-gold-light">
                  <WhatsAppIcon className="size-5" color="#121212" /> Share on WhatsApp
                </a>
              </div>
              <GiftVisual />
            </div>
          </div>
          <div className="flex flex-col rounded-[28px] bg-paper p-7 sm:p-10">
            <p className="t-label text-gold-ink">For fleets</p>
            <h3 className="t-h3 mt-3 text-ink">A free fuel check before the 2027 budget.</h3>
            <p className="t-body mt-3 text-ink-soft">We come to you, look at your vehicles and tell you what Fuel Eco Tech could save. One vehicle on trial if you want proof first.</p>
            <div className="mt-auto pt-8">
              <Link href="/enquire?sector=FET" className="q-btn min-h-12 bg-ink px-6 text-paper hover:bg-black">Book the free check</Link>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
