/**
 * Served in place of a build file that no longer exists: a device is opening an old saved
 * page. Clears the saved copy and opens the current one, once.
 */
(async () => {
  const KEY = 'meajuda_recuperado';
  try {
    if (Date.now() - Number(sessionStorage.getItem(KEY) || 0) < 15000) return;
    sessionStorage.setItem(KEY, String(Date.now()));
    for (const name of await caches.keys()) await caches.delete(name);
  } catch {
    return;
  }
  location.reload();
})();
