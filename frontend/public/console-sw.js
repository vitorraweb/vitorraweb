/* Vitorra console alerts (Web Push). Registered by lib/console-alerts.ts with
   scope /admin/. Shows the alert the server sends and, on click, focuses an
   open console tab on that screen or opens one. Nothing else is cached here. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { data = { title: "Vitorra", body: event.data ? event.data.text() : "" }; }
  const title = data.title || "Vitorra";
  const url = typeof data.url === "string" && data.url.startsWith("/") ? data.url : "/admin";
  event.waitUntil((async () => {
    await self.registration.showNotification(title, {
      body: data.body || "",
      icon: "/logo.png",
      badge: "/logo.png",
      tag: data.tag || undefined,
      data: { url },
    });
    // Let open console tabs refresh their bell straight away.
    const tabs = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    tabs.forEach((c) => c.postMessage({ type: "vitorra:alert" }));
  })());
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL((event.notification.data && event.notification.data.url) || "/admin", self.location.origin).href;
  event.waitUntil((async () => {
    const tabs = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const tab = tabs.find((c) => new URL(c.url).pathname.startsWith("/admin"));
    if (tab) { await tab.focus(); if ("navigate" in tab) return tab.navigate(url); return; }
    return self.clients.openWindow(url);
  })());
});
