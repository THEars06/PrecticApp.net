const timeZone = 'Europe/Athens';

export const publicationTime = new Intl.DateTimeFormat('tr-TR', {
  timeZone, dateStyle: 'short', timeStyle: 'short',
});

const offsetFormat = new Intl.DateTimeFormat('en', { timeZone, timeZoneName: 'shortOffset' });

function offsetAt(timestamp: number) {
  const zone = offsetFormat.formatToParts(timestamp).find(part => part.type === 'timeZoneName');
  return Number(zone?.value.replace('GMT', '')) * 3_600_000;
}

export function athensToUtc(value: string) {
  const wallTime = Date.parse(value + ':00Z');
  if (!Number.isFinite(wallTime)) return null;

  // Check both sides of a clock change. During the repeated hour, use the first occurrence.
  for (const delta of [-12, 12]) {
    const utc = wallTime - offsetAt(wallTime + delta * 3_600_000);
    if (utc + offsetAt(utc) === wallTime) return new Date(utc);
  }
  return null;
}
