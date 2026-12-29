// Runs before the first paint so dark mode doesn't flash.
(function () {
  try {
    var stored = localStorage.getItem('fg.theme');
    var prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    var dark = stored === 'dark' || ((stored === 'system' || !stored) && prefersDark);
    if (dark) document.documentElement.classList.add('dark');
  } catch (e) {}
})();
