import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { ArrowRight, Car, Star } from "lucide-react";
import { Container } from "@/components/system";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import { formatUgx } from "@/lib/fet-pricing";
import { SEASON_PHOTOS, type SeasonPhoto } from "@/lib/season";

/* ─── Christmas on the shop front (lib/season decides when) ───────────────────
   The Quiet Authority look stays: paper cards, ink type, gold as a line. The
   season adds pine green and berry red as accents, fairy lights, bunting and
   one story told with real Ugandan roads. Every offer named here is a real
   one (planning/12): the deposit and instalments come from the backend,
   batteries are imported to order (1–2 weeks), the referral reward and the
   free fleet assessment are standing offers. No countdowns, no invented stock.
   Motion is CSS only (globals.css "Christmas") and stops under reduced motion. */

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
      // Non-uniform delays so the string never pulses in step.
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

/** Party bunting along the top edge of a band. Decorative. */
export function Bunting({ className = "" }: { className?: string }) {
  const n = 28, w = 1200;
  const flags = ["#B3261E", "#E6C65C", "#F3F1EC", "#2E7D32"];
  return (
    <svg aria-hidden="true" viewBox={`0 0 ${w} 34`} preserveAspectRatio="none" className={`pointer-events-none block h-6 w-full sm:h-7 ${className}`}>
      <path d={`M0,3 Q${w / 2},22 ${w},3`} stroke="#E6C65C" strokeWidth="1.5" fill="none" vectorEffect="non-scaling-stroke" />
      {Array.from({ length: n }, (_, i) => {
        const t = (i + 0.5) / n, x = t * w;
        const y = (1 - t) ** 2 * 3 + 2 * (1 - t) * t * 22 + t * t * 3;
        return <polygon key={i} points={`${x - 15},${y} ${x + 15},${y} ${x},${y + 24}`} fill={flags[i % 4]} />;
      })}
    </svg>
  );
}

function Credit({ photo, dark = false }: { photo: SeasonPhoto; dark?: boolean }) {
  return (
    <p className={`mt-2 text-[11px] leading-snug ${dark ? "text-ink-fg-muted" : "text-ink-muted"}`}>
      Photo: <a href={photo.source} target="_blank" rel="noopener noreferrer" className="underline decoration-dotted underline-offset-2 hover:text-gold-ink">{photo.author}</a>
      {", "}
      {photo.licenceUrl ? <a href={photo.licenceUrl} target="_blank" rel="noopener noreferrer license" className="underline decoration-dotted underline-offset-2">{photo.licence}</a> : photo.licence}
      {", via Wikimedia Commons"}
    </p>
  );
}

/** The season's offers, as a band under the header (Jumia-style, but only true offers). */
export function FestiveRibbon({ deposit, months, varta }: { deposit: number; months: number; varta: boolean }) {
  const offers: { label: string; href: string }[] = [
    ...(varta ? [{ label: "Batteries: order early, ready in 1–2 weeks", href: "/products/varta-batteries#varta-finder" }] : []),
    ...(deposit > 0 && months > 0 ? [{ label: `Fuel Eco Tech: ${formatUgx(deposit)} today, rest over ${months} months`, href: "/products/fuel-eco-tech/buy" }] : []),
    { label: "Give UGX 100,000, get UGX 100,000", href: "/products/fuel-eco-tech/buy" },
  ];
  return (
    <aside aria-label="Christmas at Vitorra" className="relative bg-pine text-ink-fg">
      <Bunting />
      <Container className="flex flex-col gap-3 pb-4 pt-2 lg:flex-row lg:items-center lg:gap-8">
        <p className="flex shrink-0 flex-wrap items-center gap-x-2 font-serif text-[1.35rem] font-semibold tracking-wide text-[#E6C65C]">
          <Star aria-hidden="true" className="size-4 fill-current" />
          Ssekukkulu Ennungi!
          <span className="font-sans text-sm font-normal tracking-normal text-ink-fg/75">Merry Christmas from Vitorra</span>
        </p>
        <ul className="-mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] lg:ml-auto lg:flex-wrap lg:justify-end lg:overflow-visible">
          {offers.map((o) => (
            <li key={o.label} className="snap-start shrink-0">
              <Link href={o.href} className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-ink-fg/10 px-4 text-sm text-ink-fg transition-colors duration-200 hover:bg-ink-fg/20">
                {o.label}
                <ArrowRight aria-hidden="true" className="size-3.5" />
              </Link>
            </li>
          ))}
        </ul>
      </Container>
    </aside>
  );
}

type Chapter = { photo: SeasonPhoto; kicker: string; title: string; body: string; cta: string; href: string };

/** "From the taxi park to jjajja's gate": the trip home, four stops, one road. */
export function ChristmasRoad({ deposit, months, varta }: { deposit: number; months: number; varta: boolean }) {
  const chapters: Chapter[] = [
    {
      photo: SEASON_PHOTOS.taxiPark, kicker: "Leaving Kampala", title: "The jam starts before Natete.",
      body: "Stop-and-go traffic is where fuel disappears. Fuel Eco Tech helps the engine burn it more completely.",
      cta: "Use less fuel", href: "/products/fuel-eco-tech/buy",
    },
    {
      photo: SEASON_PHOTOS.mabira, kicker: "The long road", title: "Masaka side, Mbale side, Gulu side.",
      body: "Put in your monthly fuel spend and see what the trip costs you, and what you could keep.",
      cta: "Work out my saving", href: "/products/fuel-eco-tech#fet-calculator",
    },
    varta
      ? {
          photo: SEASON_PHOTOS.equator, kicker: "The photo stop", title: "Smile at the Equator. Then start the car.",
          body: "A tired battery gives up on a cold village morning. Order a genuine Varta early: we import it for you in 1–2 weeks.",
          cta: "Find my battery", href: "/products/varta-batteries#varta-finder",
        }
      : {
          photo: SEASON_PHOTOS.equator, kicker: "The photo stop", title: "Smile at the Equator.",
          body: "Every trip west stops here for the picture. Fewer stops at the pump on the way make it a better day.",
          cta: "See the prices", href: "/products/fuel-eco-tech/buy",
        },
    {
      photo: SEASON_PHOTOS.kampalaEvening, kicker: "Back in January", title: "School fees, rent, and the jam again.",
      body: deposit > 0 && months > 0
        ? `Fit Fuel Eco Tech now with ${formatUgx(deposit)} and pay the rest over ${months} months, with no extra charge.`
        : "Fit Fuel Eco Tech before the new year's driving starts, and use less fuel on every trip.",
      cta: "See the monthly price", href: "/products/fuel-eco-tech/buy",
    },
  ];

  return (
    <section aria-labelledby="xmas-road" className="pb-16 sm:pb-24">
      <Container>
        <p className="t-label text-berry">Ssekukkulu on the road</p>
        <h2 id="xmas-road" className="t-h2 mt-3 max-w-[40rem] text-ink">From the taxi park to jjajja&apos;s gate.</h2>
        <p className="t-lead mt-4 max-w-[36rem] text-ink-soft">Every December, Kampala packs up and drives home. Four stops on the way, and how we make each one easier.</p>

        {/* The road the four stops sit on; a car drives it. Decorative. */}
        <div aria-hidden="true" className="relative mt-10 hidden h-9 overflow-hidden rounded-full bg-ink lg:block">
          <div className="absolute inset-x-6 top-1/2 h-0 -translate-y-1/2 border-t-2 border-dashed border-[#E6C65C]/70" />
          <div className="absolute inset-0 grid grid-cols-4">
            {chapters.map((_, i) => (
              <span key={i} className="relative">
                <span className="absolute left-1/2 top-1/2 grid size-6 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-[#E6C65C] text-xs font-bold text-ink">{i + 1}</span>
              </span>
            ))}
          </div>
          <div className="xmas-drive absolute inset-0">
            <span className="absolute left-0 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-full bg-berry text-ink-fg shadow-md">
              <Car className="size-4" />
            </span>
          </div>
        </div>

        <ol className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {chapters.map((c, i) => (
            <li key={c.kicker} className="flex flex-col rounded-[28px] bg-paper p-4 sm:p-5">
              <div className="relative aspect-[4/3] overflow-hidden rounded-[20px] bg-paper-tile">
                <Image src={c.photo.src} alt={c.photo.alt} fill sizes="(min-width: 1024px) 300px, (min-width: 640px) 45vw, 92vw" className="xmas-drift object-cover" />
                <span className="absolute left-3 top-3 grid size-8 place-items-center rounded-full bg-paper/95 text-sm font-bold text-ink lg:hidden">{i + 1}</span>
              </div>
              <Credit photo={c.photo} />
              <p className="t-label mt-4 text-gold-ink">{c.kicker}</p>
              <h3 className="mt-1.5 text-lg font-semibold leading-snug text-ink">{c.title}</h3>
              <p className="t-small mt-2 text-ink-soft">{c.body}</p>
              <Link href={c.href} className="mt-auto inline-flex items-center gap-1.5 pt-4 text-sm font-semibold text-ink hover:text-gold-ink">
                {c.cta} <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  );
}

/** "Christmas at Vitorra": the referral, told with our own launch photo, and the fleet offer. */
export function FestiveOffers({ whatsappShare }: { whatsappShare: string }) {
  return (
    <section aria-labelledby="xmas-offers" className="pb-16 sm:pb-24">
      <Container>
        <div className="grid gap-4 sm:gap-5 lg:grid-cols-3">
          <div className="relative isolate overflow-hidden rounded-[28px] bg-pine text-ink-fg lg:col-span-2">
            <Bunting />
            <div className="grid items-center gap-6 p-7 pt-5 sm:grid-cols-2 sm:p-10 sm:pt-6">
              <div>
                <p className="t-label text-[#E6C65C]">Christmas at Vitorra</p>
                <h2 id="xmas-offers" className="t-h2 mt-3 text-ink-fg">Give UGX 100,000. Get UGX 100,000.</h2>
                <p className="t-body mt-3 text-ink-fg/80">
                  That friend who says fuel is eating their money? Send them our way. They get UGX 100,000 off at fitting, and you get UGX 100,000 credit or a free service once their device is fitted and paid.
                </p>
                <a href={whatsappShare} target="_blank" rel="noopener noreferrer" className="q-btn mt-6 min-h-12 bg-[#25D366] text-white hover:bg-[#1FBE5A]">
                  <WhatsAppIcon className="size-5" color="#FFFFFF" /> Share on WhatsApp
                </a>
              </div>
              <figure>
                <div className="relative aspect-[4/3] overflow-hidden rounded-[20px]">
                  <Image src="/press/launch-team.jpg" alt="The Vitorra team together at the Fuel Eco Tech launch in Kampala" fill sizes="(min-width: 1024px) 380px, 90vw" className="xmas-drift object-cover" />
                </div>
                <figcaption className="mt-2 text-[11px] text-ink-fg-muted">The Vitorra team at the Fuel Eco Tech launch, Kampala.</figcaption>
              </figure>
            </div>
          </div>
          <div className="flex flex-col rounded-[28px] bg-paper p-7 sm:p-10">
            <p className="t-label text-berry">For fleets</p>
            <h3 className="t-h3 mt-3 text-ink">A free fuel check before the 2027 budget.</h3>
            <p className="t-body mt-3 text-ink-soft">Many fleets slow down over Christmas. We come to you, look at your vehicles and tell you which device fits and what it could save. One vehicle on trial if you want proof first.</p>
            <div className="mt-auto pt-6">
              <Link href="/enquire?sector=FET" className="q-btn min-h-12 bg-ink text-ink-fg hover:bg-ink/85">Book the free assessment</Link>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
