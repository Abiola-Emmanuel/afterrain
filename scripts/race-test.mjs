// Ten accounts go for the last bottle of the "Race test" drop at once.
// Run: node --env-file=.env.local scripts/race-test.mjs
import { createClient } from "@supabase/supabase-js";

// `npm test` picks up *-test.mjs files; this one writes to the real database.
if (process.env.NODE_TEST_CONTEXT) process.exit(0);

function stop(message) {
  console.error(`STOPPED: ${message}`);
  process.exit(1);
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!url || !key) stop("Missing Supabase values. Run with --env-file=.env.local");

const newClient = () =>
  createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const visitor = newClient(); // never logs in

async function findDrop() {
  const { data, error } = await visitor
    .from("drops")
    .select("id, opens_at, stock, reserved")
    .eq("name", "Race test");
  if (error) stop(`Couldn't read the drop: ${error.message}`);
  if (data.length !== 1) stop(`Expected one drop named "Race test", found ${data.length}.`);
  return data[0];
}

const drop = await findDrop();
const left = drop.stock - drop.reserved;
if (left !== 1) stop(`"Race test" has ${left} bottles left, not 1.`);
if (Date.parse(drop.opens_at) > Date.now()) stop(`"Race test" isn't open yet.`);

// One at a time, so a rejected email domain stops after the first try.
const users = [];
const run = Date.now();
for (let i = 1; i <= 10; i++) {
  const client = newClient();
  const { data, error } = await client.auth.signUp({
    email: `racetest-${run}-${i}@example.com`,
    password: crypto.randomUUID(),
  });
  if (error) stop(`Sign-up ${i} failed (${error.code}): ${error.message}`);
  if (!data.session) stop(`Sign-up ${i} didn't log in. Is "Confirm email" turned on?`);
  users.push({ client, id: data.user.id });
}

const reserve = (client) => client.rpc("reserve", { p_drop_id: drop.id });
const results = await Promise.all(users.map((u) => reserve(u.client)));

function check(name, passed, got) {
  console.log(`${passed ? "PASS" : "FAIL"}  ${name}${passed ? "" : ` (got: ${got})`}`);
  if (!passed) process.exitCode = 1;
}

const outcomes = results.map((r) => r.error?.message ?? "success");
const wins = outcomes.filter((o) => o === "success").length;
const soldOut = outcomes.filter((o) => o === "sold_out").length;
check("exactly 1 reserve succeeds", wins === 1, `${wins} succeeded`);
check("the other 9 get sold_out", soldOut === 9, outcomes.join(", "));
const { reserved } = await findDrop();
check("the drop shows 1 reserved", reserved === 1, `${reserved} reserved`);

const winner = users[outcomes.indexOf("success")];
const loser = users[outcomes.findIndex((o) => o !== "success")];

if (winner && loser) {
  const again = await reserve(winner.client);
  check("winner trying again gets already_reserved",
    again.error?.message === "already_reserved", again.error?.message ?? "success");

  const see = (client) =>
    client.from("reservations").select("id").eq("drop_id", drop.id).eq("user_id", winner.id);
  const own = await see(winner.client);
  const other = await see(loser.client);
  // The winner must see it, or "the loser sees nothing" proves nothing.
  check("a loser can't see the winner's reservation",
    own.data?.length === 1 && other.data?.length === 0,
    `winner sees ${own.data?.length ?? own.error.message}, loser sees ${other.data?.length ?? other.error.message}`);
} else {
  check("repeat and privacy checks", false, "no winner and loser to test with");
}

const anonymous = await reserve(visitor);
// 42501 is the database's "permission denied".
check("reserving without logging in is refused",
  anonymous.error?.code === "42501" || anonymous.error?.message === "not_logged_in",
  anonymous.error?.message ?? "success");
