const dateOptions: Intl.DateTimeFormatOptions = { day: "2-digit", month: "short", year: "numeric" };

export function formatTableDate(date: Date | string | null | undefined) {
  return date ? new Date(date).toLocaleDateString("vi-VN", dateOptions) : "—";
}

export function formatTableDateTime(date: Date | string | null | undefined) {
  return date
    ? new Date(date).toLocaleDateString("vi-VN", { ...dateOptions, hour: "2-digit", minute: "2-digit" })
    : "—";
}
