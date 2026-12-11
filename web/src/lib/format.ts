const clock = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

export function formatClockTime(iso: string) {
  const date = new Date(iso);
  if (!Number.isFinite(date.valueOf())) return null;
  const parts = clock.formatToParts(date);
  const hour = parts.find(({ type }) => type === 'hour')?.value;
  const minute = parts.find(({ type }) => type === 'minute')?.value;
  return `${hour}:${minute}`;
}

export function formatTimestamp(iso: string) {
  const date = new Date(iso);
  if (!Number.isFinite(date.valueOf())) return null;
  const parts = Object.fromEntries(
    clock.formatToParts(date).map(({ type, value }) => [type, value]),
  );
  return `${parts.day}/${parts.month}/${parts.year} ${parts.hour}:${parts.minute}:${parts.second}`;
}

export const formatNumber = new Intl.NumberFormat('vi-VN', {
  maximumFractionDigits: 3,
}).format;

export function slugify(label: string) {
  return label
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

// `datetime-local` inputs show Vietnam time (GMT+7, no daylight saving); the
// API takes canonical UTC with milliseconds.
const vnOffsetMs = 7 * 60 * 60 * 1000;

export function vnLocalToIso(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const [, year, month, day, hour, minute] = match.map(Number) as number[];
  const ms = Date.UTC(year!, month! - 1, day!, hour!, minute!) - vnOffsetMs;
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
}

export function isoToVnLocal(iso: string) {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return '';
  return new Date(ms + vnOffsetMs).toISOString().slice(0, 16);
}
