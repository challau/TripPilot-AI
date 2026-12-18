try {
  const scheme = window.localStorage.getItem('color-scheme');
  if (scheme === 'dark' || scheme === 'light') document.querySelector('meta[name="color-scheme"]').content = scheme;
} catch {
  // The system colour scheme works when browser storage is disabled.
}
