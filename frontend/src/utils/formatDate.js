const dateOptions = { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' };

export const formatDate = (date) => new Intl.DateTimeFormat('en-IN', dateOptions).format(new Date(date));

export function todayIso() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}
