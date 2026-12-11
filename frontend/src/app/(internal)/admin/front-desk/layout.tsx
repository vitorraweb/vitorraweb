import type { Metadata, Viewport } from "next";

/* The reception tablet installs as a full-screen app: open /admin/front-desk in
   Chrome (Android) and choose "Install app", or in Safari (iPad) "Add to Home Screen". */
export const metadata: Metadata = {
  title: "Vitorra · Front desk",
  robots: { index: false, follow: false },
  manifest: "/frontdesk.webmanifest",
  appleWebApp: { capable: true, title: "Front desk", statusBarStyle: "default" },
};

export const viewport: Viewport = { themeColor: "#FFFFFF" };

export default function FrontDeskLayout({ children }: { children: React.ReactNode }) {
  return children;
}
