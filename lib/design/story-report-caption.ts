const reportTime = new Intl.DateTimeFormat("fa-IR", {
  day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
  hourCycle: "h23", timeZone: "Asia/Tehran",
});

/** Stable display metadata based on the saved output ID and timestamp. */
export function storyReportCaption(id: string, createdAt: number) {
  return {
    code: "CS-" + id.replace(/-/g, "").slice(0, 12).toUpperCase(),
    registeredAt: reportTime.format(createdAt),
  };
}
