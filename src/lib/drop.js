// What the reserve button shows. The first match wins.
export function buttonState({ drop, mine, loggedIn, now }) {
  if (mine) return "reserved";
  if (drop.reserved >= drop.stock) return "sold_out";
  if (Date.parse(drop.opens_at) > now) return "opens_soon";
  return loggedIn ? "reserve" : "login";
}

export function countdown(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 86400)}d ${Math.floor(s / 3600) % 24}h ${Math.floor(s / 60) % 60}m ${s % 60}s`;
}

const LOG_IN = "Please log in again to reserve.";

// Errors raised by the reserve database function.
const MESSAGES = {
  not_logged_in: LOG_IN,
  already_reserved: "You already have a bottle from this drop.",
  not_open_yet: "This drop isn't open yet.",
  sold_out: "Sorry, the last bottle has just gone.",
  drop_not_found: "This drop is no longer available.",
};

export function errorMessage(error) {
  if (Object.hasOwn(MESSAGES, error.message)) return MESSAGES[error.message];
  // Logged out or an expired login: the database refuses before the function runs.
  if (error.code === "42501" || error.code === "PGRST301" || error.code === "PGRST303") {
    return LOG_IN;
  }
  console.error("Reserve error:", error.code, error.message);
  return "Couldn't reserve. Check your connection and try again.";
}
