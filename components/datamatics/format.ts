const dayMonth = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
});
const time = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
});

/** `16 MAY` (rendered uppercase), for the mono data voice. */
export function formatDay(timestamp: number) {
  return dayMonth.format(timestamp).toUpperCase();
}

export function formatTime(timestamp: number) {
  return time.format(timestamp);
}

/** `04`, for counts in labels. */
export function padCount(count: number) {
  return String(count).padStart(2, "0");
}
