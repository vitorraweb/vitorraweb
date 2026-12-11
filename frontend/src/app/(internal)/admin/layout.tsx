import type { Metadata, Viewport } from "next";
import { ConsoleShell } from "@/components/admin/ConsoleShell";

/* The console installs as an app (iPhone: Safari → Share → Add to Home Screen;
   Android: Chrome → Install app). Installed, it opens full screen, signs in
   with Face ID and receives alerts on the lock screen. The front desk sets its
   own manifest (admin/front-desk/layout.tsx). */
export const metadata: Metadata = {
  title: "Vitorra Console",
  robots: { index: false, follow: false },
  manifest: "/console.webmanifest",
  appleWebApp: { capable: true, title: "Vitorra", statusBarStyle: "default" },
};

export const viewport: Viewport = { themeColor: "#FFFFFF" };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <ConsoleShell>{children}</ConsoleShell>;
}
