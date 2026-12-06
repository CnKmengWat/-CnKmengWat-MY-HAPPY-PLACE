importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js");
importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js");

firebase.initializeApp({
  apiKey: "AIzaSyAX8ciACNuzHIxeMm58NXQcnk89E0-dIlE",
  authDomain: "nan-party.firebaseapp.com",
  projectId: "nan-party",
  storageBucket: "nan-party.firebasestorage.app",
  messagingSenderId: "689089563799",
  appId: "1:689089563799:web:4af31b77ea4e14aeb5edd2",
  measurementId: "G-5KDR198M13"
});
const messaging = firebase.messaging();
messaging.onBackgroundMessage((payload) => {
  const data = payload.data || {};
  self.registration.showNotification(data.title || "NAN PARTY", {
    body: data.body || "អ្នកមានការជូនដំណឹងថ្មី",
    icon: "./assets/nan-party-play-store-icon.svg",
    badge: "./assets/nan-party-play-store-icon.svg",
    data: { url: data.url || "/" },
    tag: "nan-party-" + Date.now()
  });
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/", self.location.origin).href;
  event.waitUntil((async () => {
    const windows = await clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of windows) {
      if ("focus" in client) { await client.focus(); if ("navigate" in client) await client.navigate(target); return; }
    }
    if (clients.openWindow) await clients.openWindow(target);
  })());
});

const CACHE='nan-party-v109';
const ASSETS=['./','./index.html','./style.css','./nanora-reference-ui.css','./app.js','./config.js','./manifest.json','./assets/nan-party-play-store-icon.svg'];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(ASSETS)));
  self.skipWaiting();
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('nan-party-') && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== location.origin) return;
  event.respondWith(fetch(event.request).then(response => {
    if (response.ok) { const copy = response.clone(); caches.open(CACHE).then(cache => cache.put(event.request, copy)); }
    return response;
  }).catch(async () => (await caches.match(event.request)) || caches.match('./index.html')));
});
