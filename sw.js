// Service Worker for Grand Golf Ranking App

const CACHE_NAME = 'grandgolf-v1';
const ASSETS_TO_CACHE = [
    '/',
    '/index.html',
    '/ranking.html',
    '/style.css',
    '/input.js',
    '/ranking.js',
    '/manifest.json'
];

// インストール時: アセットをキャッシュ
self.addEventListener('install', (event) => {
    console.log('Service Worker: Installing...');
    
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => {
                console.log('Service Worker: Caching assets');
                return cache.addAll(ASSETS_TO_CACHE);
            })
            .catch((error) => {
                console.error('Service Worker: Cache failed', error);
            })
    );

    self.skipWaiting();
});

// アクティベート時: 古いキャッシュを削除
self.addEventListener('activate', (event) => {
    console.log('Service Worker: Activating...');
    
    event.waitUntil(
        caches.keys()
            .then((cacheNames) => {
                return Promise.all(
                    cacheNames
                        .filter((name) => name !== CACHE_NAME)
                        .map((name) => caches.delete(name))
                );
            })
    );

    return self.clients.claim();
});

// フェッチ時: キャッシュファーストで対応
self.addEventListener('fetch', (event) => {
    event.respondWith(
        caches.match(event.request)
            .then((response) => {
                // キャッシュにあればそれを返す
                if (response) {
                    return response;
                }

                // キャッシュになければネットワークから取得
                return fetch(event.request)
                    .then((response) => {
                        // レスポンスが有効かチェック
                        if (!response || response.status !== 200 || response.type !== 'basic') {
                            return response;
                        }

                        // レスポンスをキャッシュに保存
                        const responseToCache = response.clone();
                        caches.open(CACHE_NAME)
                            .then((cache) => {
                                cache.put(event.request, responseToCache);
                            });

                        return response;
                    })
                    .catch(() => {
                        // オフライン時の代替ページ（オプション）
                        console.log('Service Worker: Fetch failed, offline');
                    });
            })
    );
});

