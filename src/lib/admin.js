const pad = (n) => String(n).padStart(2, "0");

// A datetime-local input holds a time with no zone: the person's own.
export function toLocalInput(iso) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function fromLocalInput(value) {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

// The largest number the database column can hold.
const MAX_STOCK = 2147483647;

export function parseStock(text) {
  const value = String(text).trim();
  return /^\d+$/.test(value) && Number(value) <= MAX_STOCK ? Number(value) : null;
}

export function saveError(error) {
  // 23514 is a broken table rule. Stock is already known to be 0 or more here.
  if (error.code === "23514" && error.message.includes("reserved_within_stock")) {
    return "Stock can't be lower than the number of bottles already reserved. Enter that number or more.";
  }
  console.error("Save drop error:", error.code, error.message);
  return "Couldn't save. Check your connection and try again.";
}
