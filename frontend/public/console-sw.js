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
      // A visitor at reception: answer from the alert (Android shows these buttons).
      actions: Array.isArray(data.actions) ? data.actions.slice(0, 2).map((a) => ({ action: a.action, title: a.title })) : undefined,
      requireInteraction: Array.isArray(data.actions) || undefined,
      data: { url, posts: Array.isArray(data.actions) ? Object.fromEntries(data.actions.map((a) => [a.action, a.post])) : {} },
    });
    // Let open console tabs refresh their bell straight away.
    const tabs = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    tabs.forEach((c) => c.postMessage({ type: "vitorra:alert" }));
  })());
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const post = event.action && event.notification.data && event.notification.data.posts && event.notification.data.posts[event.action];
  if (typeof post === "string" && post.startsWith(self.location.protocol)) {
    // "I'm coming" / "Busy": tell reception straight away, then confirm on this phone.
    event.waitUntil((async () => {
      let ok = false;
      try { ok = (await fetch(post, { method: "POST", headers: { Accept: "application/json" } })).ok; } catch { ok = false; }
      await self.registration.showNotification(ok ? "Reception has been told" : "Couldn't reach reception", {
        body: ok ? (event.action === "coming" ? "They will tell the visitor you are on your way." : "They will tell the visitor about 10 minutes.") : "Open the console to answer.",
        icon: "/logo.png", badge: "/logo.png", tag: "visit-answer", data: { url: "/admin" },
      });
    })());
    return;
  }
  const url = new URL((event.notification.data && event.notification.data.url) || "/admin", self.location.origin).href;
  event.waitUntil((async () => {
    const tabs = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const tab = tabs.find((c) => new URL(c.url).pathname.startsWith("/admin"));
    if (tab) { await tab.focus(); if ("navigate" in tab) return tab.navigate(url); return; }
    return self.clients.openWindow(url);
  })());
});
