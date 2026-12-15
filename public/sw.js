// Prime's service worker (R2.5): Web Push only. No fetch handler and no cache: offline use is out of scope.

self.addEventListener("push", (event) => {
  const notice = event.data ? event.data.json() : {};
  event.waitUntil(
    self.registration.showNotification(notice.title || "Prime", {
      body: notice.body,
      icon: "/icons/icon-192.png",
      // one notice per kind on a device: a new one replaces the last instead of piling up
      tag: notice.tag,
      renotify: false,
      data: { url: notice.url || "/" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data.url, self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
      const open = windows.find((client) => client.url === url);
      return open ? open.focus() : self.clients.openWindow(url);
    }),
  );
});
