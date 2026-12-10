import { ArrowUpRight } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Magnetic } from "@/components/motion/Magnetic";
import { cn } from "@/lib/utils";

/* ─── Main call to action ─────────────────────────────────────────────────────
   Was an outline disc (the 2026 editorial style). Since the December 2026 shop
   upgrade it is the site's pill button: black on light, gold on dark, leaning
   gently toward the pointer (Magnetic). One per section. The name is kept so
   every page that uses it follows without changes.                          */

export function CircleLink({
  href,
  children,
  onInk = false,
  size = "md",
  external = false,
  className,
}: {
  href: string;
  children: React.ReactNode;
  onInk?: boolean;
  size?: "sm" | "md" | "lg";
  external?: boolean;
  className?: string;
}) {
  const height = { sm: "min-h-11 px-5", md: "min-h-12 px-6", lg: "min-h-14 px-7 text-base" }[size];
  const inner = (
    <>
      <span>{children}</span>
      <ArrowUpRight aria-hidden="true" className="h-4 w-4 shrink-0" />
    </>
  );
  const props = {
    className: cn("q-btn", height, onInk ? "bg-gold text-ink hover:bg-gold-light" : "bg-ink text-paper hover:bg-black", className),
  };

  return (
    <Magnetic strength={0.18}>
      {external ? (
        <a href={href} target="_blank" rel="noopener noreferrer" {...props}>{inner}</a>
      ) : (
        <Link href={href} {...props}>{inner}</Link>
      )}
    </Magnetic>
  );
}
