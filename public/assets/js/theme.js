// Applied before styles are painted. A first visit always starts in light mode.
(() => {
  let preference = 'light';
  try { preference = localStorage.getItem('avt-theme') || 'light'; } catch { /* Storage can be unavailable. */ }
  if (!['light', 'dark', 'system'].includes(preference)) preference = 'light';
  const dark = preference === 'dark' || (preference === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.documentElement.dataset.themePreference = preference;
  document.documentElement.dataset.bsTheme = dark ? 'dark' : 'light';
})();
