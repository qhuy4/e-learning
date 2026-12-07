export const formatCount = new Intl.NumberFormat("vi-VN").format;
export const formatMoney = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 2,
}).format;

export const formatCompact = new Intl.NumberFormat("vi-VN", {
  notation: "compact",
  maximumFractionDigits: 1,
}).format;

export function formatDate(date: string, short = false) {
  const [year, month, day] = date.split("-");
  return short ? `${day}/${month}` : `${day}/${month}/${year}`;
}
