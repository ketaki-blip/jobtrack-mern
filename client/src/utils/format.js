/**
 * "12 Jan 2027", or an em dash when there's no date.
 * Shown in UTC because date-only inputs are stored as UTC midnight;
 * using local time would show the previous day for users west of UTC.
 */
export function formatDate(value) {
  if (!value) return '—';
  return new Date(value).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/** ISO date -> "YYYY-MM-DD" for <input type="date">. */
export function toDateInput(value) {
  if (!value) return '';
  return new Date(value).toISOString().slice(0, 10);
}
