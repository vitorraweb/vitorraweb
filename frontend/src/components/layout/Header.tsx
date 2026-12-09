"use client";

import { CONTACT_PHONE } from "@/lib/constants";
import { Link, usePathname } from "@/i18n/navigation";
import Image from "next/image";
import { useState, useEffect } from "react";
import { useTranslations } from "next-intl";
import { Menu, X, ShoppingBag, User, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { useCart } from "@/lib/cart";
import { COFFEE_SHOP_ENABLED, DIGITAL_SALES_ENABLED, VARTA_LIVE, isParked } from "@/lib/config";
import LanguageSwitcher from "@/components/layout/LanguageSwitcher";
import { Magnetic } from "@/components/motion/Magnetic";

/* ─── Header — Quiet Authority ────────────────────────────────────────────────
   Two tiers, the way holdings groups like LVMH structure it:
     • a thin utility row — careers, blog, contact, language, account;
     • the main row, which leads with the four businesses, because those are
       what a client arrives for. (The old floating pill hid them in a
       "Products" dropdown, one hover away.)
   A solid paper bar with a hairline, not a floating shadowed pill. The utility
   row folds away once the page scrolls, leaving a 64px bar.                  */

const businesses = ([
  { key: "fet", href: "/products/fuel-eco-tech" },
  ...(VARTA_LIVE ? [{ key: "varta", href: "/products/varta-batteries" } as const] : []),
  { key: "seal", href: "/products/seal-wound-spray" },
  { key: "coffee", href: "/products/coffee" },
  { key: "logistics", href: "/products/logistics" },
] as const).filter((b) => !isParked(b.key));

const utilityLinks = [
  { key: "careers", href: "/careers" },
  { key: "blog", href: "/blog" },
  { key: "contact", href: "/contact" },
] as const;

function CartButton({ onNavigate }: { onNavigate?: () => void }) {
  const { count, ready } = useCart();
  const t = useTranslations("header");
  return (
    <Link
      href="/shop/cart"
      onClick={onNavigate}
      aria-label={`${t("cartAria")}${ready && count ? `, ${count}` : ""}`}
      className="relative inline-flex items-center gap-1.5 text-ink-muted hover:text-ink transition-colors"
    >
      <ShoppingBag aria-hidden="true" className="h-4 w-4" />
      {ready && count > 0 && <span className="font-numeric text-ink">{count > 9 ? "9+" : count}</span>}
    </Link>
  );
}

function Wordmark({ small = false, light = false, onNavigate }: { small?: boolean; light?: boolean; onNavigate?: () => void }) {
  return (
    <Link href="/" onClick={onNavigate} className="flex items-center gap-3 shrink-0" aria-label="Vitorra Holdings Limited, home">
      <Image src="/logo.png" alt="" width={small ? 30 : 34} height={small ? 30 : 34} className={light ? "" : "mix-blend-multiply"} priority />
      <span className="flex flex-col leading-none">
        <span className={cn("font-display text-[1.375rem] tracking-[-0.01em] transition-colors", light ? "text-ink-fg" : "text-ink")}>Vitorra</span>
        <span className={cn("t-label text-xs tracking-[0.22em] mt-1 transition-colors", light ? "text-ink-fg-muted" : "text-ink-muted")}>Holdings Limited</span>
      </span>
    </Link>
  );
}

export default function Header({ overlay = false, languageSwitcher }: {
  /** The page opens on a full-screen photograph: the header sits transparent
      over it until the visitor scrolls, then turns solid. */
  overlay?: boolean;
  /** Replaces the site switcher — the careers portal picks its language by
      cookie, not by URL, and offers French too. */
  languageSwitcher?: React.ReactNode;
} = {}) {
  const t = useTranslations();
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [tucked, setTucked] = useState(false);
  const [open, setOpen] = useState(false);

  /* Solid once scrolled; steps out of the way while reading down, comes back
     the moment the visitor scrolls up. */
  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 24);
      if (Math.abs(y - last) > 6) {
        setTucked(y > last && y > 480);
        last = y;
      }
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const light = overlay && !scrolled && !open;

  /* Lock page scroll while the menu is open; Escape closes it. */
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const close = () => setOpen(false);

  return (
    <>
      <header
        data-hidden={tucked && !open ? "true" : "false"}
        className={cn(
          "q-scope q-header fixed inset-x-0 top-0 z-[60] border-b",
          light ? "bg-transparent border-transparent" : "bg-paper/80 backdrop-blur-xl backdrop-saturate-150 border-line",
        )}
        style={{ paddingTop: "env(safe-area-inset-top)" }}
      >
        {/* ── Utility row (desktop) ──────────────────────────────────────── */}
        <div
          className={cn(
            "hidden lg:block overflow-hidden border-b border-line transition-[height,opacity] duration-300 ease-quiet",
            scrolled ? "h-0 opacity-0 border-transparent" : "h-9 opacity-100",
            light && "border-ink-fg/15",
          )}
        >
          <div className={cn("q-container flex h-9 items-center justify-end gap-7 t-label", light ? "text-ink-fg/75" : "text-ink-muted")}>
            {utilityLinks.map((l) => (
              <Link
                key={l.key}
                href={l.href}
                aria-current={isActive(l.href) ? "page" : undefined}
                className={cn("transition-colors", light ? "hover:text-ink-fg" : "hover:text-ink", isActive(l.href) && (light ? "text-ink-fg" : "text-ink"))}
              >
                {t(`nav.${l.key}`)}
              </Link>
            ))}
            <span aria-hidden="true" className="h-3 w-px bg-line-strong" />
            {languageSwitcher ?? <LanguageSwitcher dark={light} />}
            {COFFEE_SHOP_ENABLED && <CartButton />}
            <Link
              href="/account/dashboard"
              className={cn("inline-flex items-center gap-1.5 transition-colors", light ? "hover:text-ink-fg" : "hover:text-ink")}
            >
              <User aria-hidden="true" className="h-3.5 w-3.5" />
              {t("common.myAccount")}
            </Link>
          </div>
        </div>

        {/* ── Main row ───────────────────────────────────────────────────── */}
        <div className="q-container flex h-16 items-center justify-between gap-6">
          <Wordmark light={light} onNavigate={close} />

          <nav aria-label={t("header.navigation")} className="hidden lg:block">
            <ul className="flex items-center gap-8">
              {businesses.map((b) => (
                <li key={b.key}>
                  <Link
                    href={b.href}
                    aria-current={isActive(b.href) ? "page" : undefined}
                    className={cn(
                      "relative py-5 text-[0.9375rem] transition-colors",
                      light
                        ? isActive(b.href) ? "text-ink-fg" : "text-ink-fg/80 hover:text-ink-fg"
                        : isActive(b.href) ? "text-ink" : "text-ink-soft hover:text-ink",
                      "after:absolute after:inset-x-0 after:bottom-[-1px] after:h-px after:bg-gold after:transition-transform after:duration-300 after:ease-quiet after:origin-left",
                      isActive(b.href) ? "after:scale-x-100" : "after:scale-x-0 hover:after:scale-x-100",
                    )}
                  >
                    {t(`products.${b.key}.name`)}
                  </Link>
                </li>
              ))}
              <li aria-hidden="true" className={cn("h-4 w-px", light ? "bg-ink-fg/30" : "bg-line-strong")} />
              <li>
                <Link
                  href="/about"
                  aria-current={isActive("/about") ? "page" : undefined}
                  className={cn("text-[0.9375rem] transition-colors", light ? "text-ink-fg/80 hover:text-ink-fg" : isActive("/about") ? "text-ink" : "text-ink-soft hover:text-ink")}
                >
                  {t("nav.about")}
                </Link>
              </li>
            </ul>
          </nav>

          <div className="flex items-center gap-4">
            {/* Calling to order is normal here: the number sits beside Buy. */}
            <a href={`tel:${CONTACT_PHONE.replace(/\s/g, "")}`} className={cn("hidden xl:inline text-[0.9375rem] font-numeric transition-colors", light ? "text-ink-fg/85 hover:text-ink-fg" : "text-ink-soft hover:text-ink")}>
              {CONTACT_PHONE}
            </a>
            <Magnetic className="hidden lg:inline-flex">
              <Link href={DIGITAL_SALES_ENABLED ? "/products/fuel-eco-tech/buy" : "/enquire"} className={cn("q-btn min-h-10 px-5", light ? "bg-ink-fg text-ink hover:bg-white" : "bg-ink text-paper hover:bg-black")}>
                {DIGITAL_SALES_ENABLED ? "Buy online" : t("common.requestQuote")}
              </Link>
            </Magnetic>
            <div className="lg:hidden">
              {languageSwitcher ?? <LanguageSwitcher dark={light} />}
            </div>
            <button
              type="button"
              className={cn("lg:hidden inline-flex h-11 w-11 -mr-1.5 items-center justify-center", light ? "text-ink-fg" : "text-ink")}
              onClick={() => setOpen(true)}
              aria-label={t("header.toggleMenu")}
              aria-expanded={open}
              aria-controls="site-menu"
            >
              <Menu aria-hidden="true" className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      {/* ── Mobile menu — a full sheet, businesses first ──────────────────── */}
      <div
        id="site-menu"
        role="dialog"
        aria-modal="true"
        aria-label={t("header.navigation")}
        aria-hidden={!open}
        className={cn(
          "q-scope fixed inset-0 z-[70] flex flex-col bg-paper lg:hidden transition-[opacity,visibility] duration-300 ease-quiet",
          open ? "visible opacity-100" : "invisible opacity-0",
        )}
        style={{ paddingTop: "env(safe-area-inset-top)", paddingBottom: "max(1.25rem, env(safe-area-inset-bottom))" }}
      >
        <div className="q-container flex h-16 shrink-0 items-center justify-between border-b border-line">
          <Wordmark small onNavigate={close} />
          <button
            type="button"
            onClick={close}
            aria-label={t("header.toggleMenu")}
            className="inline-flex h-10 w-10 items-center justify-center text-ink"
          >
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>

        <nav className="q-container flex-1 overflow-y-auto py-6">
          <ol className="divide-y divide-line border-b border-line">
            {businesses.map((b, i) => (
              <li key={b.key}>
                <Link
                  href={b.href}
                  onClick={close}
                  aria-current={isActive(b.href) ? "page" : undefined}
                  className="group flex items-start gap-4 py-5"
                >
                  <span className="t-label font-numeric text-gold-ink pt-2">{String(i + 1).padStart(2, "0")}</span>
                  <span className="flex-1">
                    <span className="t-h3 block text-ink">{t(`products.${b.key}.name`)}</span>
                    <span className="t-small block text-ink-muted mt-1">{t(`products.${b.key}.tagline`)}</span>
                  </span>
                  <ArrowRight aria-hidden="true" className="h-4 w-4 mt-2 text-ink-muted transition-transform group-hover:translate-x-0.5" />
                </Link>
              </li>
            ))}
          </ol>

          <ul className="mt-6 space-y-4 t-body">
            {[{ key: "about", href: "/about" }, ...utilityLinks].map((l) => (
              <li key={l.key}>
                <Link href={l.href} onClick={close} className="text-ink-soft hover:text-ink">
                  {t(`nav.${l.key}`)}
                </Link>
              </li>
            ))}
            {COFFEE_SHOP_ENABLED && (
              <li>
                <Link href="/shop" onClick={close} className="text-ink-soft hover:text-ink">
                  {t("nav.coffeeShop")}
                </Link>
              </li>
            )}
            <li>
              <Link href="/account/dashboard" onClick={close} className="inline-flex items-center gap-2 text-ink-soft hover:text-ink">
                <User aria-hidden="true" className="h-4 w-4" />
                {t("common.myAccount")}
              </Link>
            </li>
          </ul>
        </nav>

        <div className="q-container shrink-0 pt-4">
          <Link href={DIGITAL_SALES_ENABLED ? "/products/fuel-eco-tech/buy" : "/enquire"} onClick={close} className="q-btn w-full bg-ink text-paper hover:bg-black">
            {DIGITAL_SALES_ENABLED ? "Buy online" : t("common.requestQuote")}
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </>
  );
}
