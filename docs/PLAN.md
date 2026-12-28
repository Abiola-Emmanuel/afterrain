# Afterrain

**Current phase:** 6. Visuals. The bottle is on the homepage as a scroll story with four scenes; the `/bottle` test page is gone. **Next: test it on a real phone** (build order step 3), then the five calm sections.
**Done:** phase 4, foundation: Next.js app (JavaScript, Tailwind), Supabase project, database tables and access rules (SQL run by hand in Supabase, copy in `supabase/migrations`), login and account pages with email confirmation off. Sign-up, login and logout work on the live site.
**Done:** phase 5, features on plain pages: reservations and the admin page (`/admin`) are done and tested, and the race test passed.
**Live:** https://afterrain-vf4j.vercel.app/
**Process:** the `site-playbook` skill

## Brief
- **What it is:** a made-up perfume brand selling one limited-edition scent. A practice project, and the source of our first reusable parts.
- **Visitor:** someone who likes limited drops and wants a bottle before they run out.
- **Main action:** reserve a bottle, one per person.
- **Look:** wet glass, droplets, violet light that warms to gold as you scroll.
- **Signature visual:** a 3D glass bottle in the rain.

### Must have for launch
- 3D landing page with a countdown and live stock count
- Sign-up, login and logout
- Reserve a bottle
- "My reservations" page
- Admin page to add a drop and set its stock

### Not in this version
- Payments
- Several products on sale at once
- Reviews, discount codes, newsletter

### Must never go wrong
- More bottles reserved than exist
- One person reserving twice in the same drop
- One user seeing or changing another user's reservation

## Stack
Next.js, Supabase, Vercel.

## Reuse check
The parts catalogue is empty, so everything here is new. Expected to be saved afterwards: login and account pages, Supabase setup, limited-stock reservation, admin page, 3D stage, email setup.

## Pages
| Page | Its one job |
|---|---|
| `/` | Show the bottle and get the visitor to reserve |
| `/login` | Sign up or log in, then return to where they were |
| `/reset-password` | Set a new password from an emailed link (before launch) |
| `/account` | "My reservations", and log out |
| `/admin` | Add or edit a drop, set stock, see reservations. Admins only |

The reserve button has five states: opens soon, log in to reserve, reserve, reserved, sold out.

## Data
**drops:** `id`, `name`, `opens_at`, `stock`, `reserved` (starts at 0)
- Rule in the table: `reserved` is between 0 and `stock`. This blocks overselling, and also blocks an admin lowering stock below what is already reserved.
- The site shows the drop with the latest `opens_at`.

**reservations:** `id`, `drop_id`, `user_id`, `created_at`
- Rule in the table: one row per `drop_id` + `user_id`.

**admins:** `user_id`. Rows are added by hand in Supabase, never from the site.

### Who can do what
| | Visitor | Signed-in user | Admin |
|---|---|---|---|
| drops | read | read | read, add, edit all but `reserved` |
| reservations | nothing | read own | read all |
| admins | nothing | nothing | nothing |

Nobody writes to `reservations` or `drops.reserved` directly. The only way in is the database function `reserve(drop_id)`. In one transaction (all of it happens, or none of it) it:
1. Takes the user from their login, never from the page.
2. Adds 1 to `reserved`, only if the drop is open and has bottles left.
3. Adds the reservation. If the user already has one, step 2 is undone too.

### Test to leave behind
With 1 bottle left, two users reserve at the same moment: exactly one succeeds. Also: a second try by the same user fails, reserving before opening fails, and user B cannot read user A's reservation.

## Look
- **Colours, rain (dusk):** background `#6f5c80` to `#3a2e4a` to `#16111f`, liquid `#ab8bd6`, word `#efe6f5`.
- **Colours, warm:** background stays dark, plum-rose `#7c4a5e` to `#4c2a3c` to `#1d0e19`. Only the liquid (`#f59a12`, glowing) and the light turn gold. Word `#fff4da`.
- **Mood:** wet, quiet, violet.
- **Bottle:** the river stone: an uneven, flattened pebble in thick glass, with a smaller dark pebble as its cap. "01 / 90" is engraved low on the front.
- **Reference:** Auvane (motionsites `3d-website-builder`), chosen by the user. A product rises from its case, turns, opens and closes on scroll.
- **Signature:** the giant word AFTERRAIN seen through wet glass.

### The scroll (approved for now)
| Scene | Bottle | Page says |
|---|---|---|
| 1. The box | A dark box, its two lids already ajar, opens and the bottle lifts out, wet with rain | "The air after rain, in glass", countdown (or bottles left once open), reserve button |
| 2. The glass | Turns slowly while drops run down | "Rain, held in glass" |
| 3. The scent | Comes apart: cap, spray head, liquid | "What the rain leaves behind". Spray head: violet leaf. Cap: wet stone. Liquid: vetiver |
| 4. The drop | Closes again and rests inside a ring that shows bottles left | "One bottle each", live count, reserve button |

### After the scroll (approved)
Normal page sections with no live 3D. Strong type, space, and still pictures taken from our own bottle scene. Motion is limited to a soft fade as a section enters.

| Section | What it tells | Design idea |
|---|---|---|
| 1. The scent | Top, heart and base notes, and how it changes over the day | Three wide rows, one per note, each with its own colour from the rain-to-warm palette |
| 2. The bottle | Size, strength, materials, numbered 1 to 90 | Large still of the bottle on one side, a quiet spec list on the other |
| 3. How the drop works | Sign up, reserve, what happens next | Three short numbered steps |
| 4. Questions | One per person, no payment yet, cancelling | A simple list that opens on click |
| 5. Last call | Bottles left and the reserve button again | Big number, one button, then the footer |

- Auvane is one fixed screen with nothing after it. Ours must release the page after scene 4 and scroll normally from there. Its auto-glide between scenes stops at that point too. Ours only glides on in the direction of travel. (The browser's own scroll snapping was tried and dropped: it pulled slow scrollers back to the top.)
- The 3D stops drawing once it is off screen.

### Rules for the page
- Headlines, count and buttons are real HTML. Text the glass bends is also in the HTML for screen readers.
- Phones get their own layout: bottle on top, text below, fewer drops.
- A still picture shows while the 3D loads, and stays if 3D is unavailable or the visitor prefers reduced motion. The same texts then change over it.
- The live count refreshes every 10 seconds.

## Must do before launch
"Confirm email" is off in Supabase for now, so nothing sends email.

- [ ] **Email confirmation:** turn "Confirm email" back on. The link in the email logs the person in. After sign-up, show "check your email" (today the form would wrongly say the account couldn't be created). A sign-up with an existing email must look the same as a new one.
- [ ] **Password reset:** "forgot password" on `/login` (same message whether or not the email has an account) and a `/reset-password` page.
- [ ] Clear messages for an unconfirmed email and an expired link.

### Email setup notes (checked against Supabase docs, 2026-12-28)
- Free projects created on or after 3 June 2026 cannot edit email templates on the built-in sender. It also only emails Supabase team members, 2 per hour. So connect our own sender.
- **Gmail** (free, no domain): a separate account for Afterrain, 2-Step Verification on, then an app password at https://myaccount.google.com/apppasswords.
- Supabase, Authentication SMTP settings: host `smtp.gmail.com`, port `465`, username and sender = the Gmail address, password = the app password (never in the repo), sender name `Afterrain`. Limit becomes 30 per hour.
- Email provider: "Confirm email" on, minimum password length 8.
- URL configuration: Site URL `http://localhost:3000`, redirect URL `http://localhost:3000/**`. At launch use the live address for both.
- Code: a `/auth/confirm` route that calls `verifyOtp({ type, token_hash })`. Pass `emailRedirectTo` = `/auth/confirm?next=/account` and reset `redirectTo` = `/auth/confirm?next=/reset-password` (full addresses). Check `next` with `safeNext`.
- Template "Confirm signup", subject `Confirm your Afterrain account`:
  `<a href="{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=email">Confirm and log in</a>`
- Template "Reset password", subject `Reset your Afterrain password`:
  `<a href="{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=recovery">Choose a new password</a>`
- Some email scanners open links early, which shows "link expired". If so, switch to typed codes (`{{ .Token }}`).

## Running the race test again
`scripts/race-test.mjs` sends ten new accounts after the last bottle at once. It writes to the real database, so `npm test` skips it.

1. In the Supabase SQL editor, leave exactly 1 bottle in the test drop:
   `update public.drops set stock = reserved + 1 where name = 'Race test';`
2. If there is no drop with that name, add one. The old date keeps it off the site, which shows the latest `opens_at`:
   `insert into public.drops (name, opens_at, stock) values ('Race test', '2020-01-01', 1);`
3. From the project folder: `node --env-file=.env.local scripts/race-test.mjs`
4. Every line should say `PASS`.

- Each run leaves up to ten `racetest-...@example.com` accounts in Supabase.
- It needs "Confirm email" off. Once that is turned on for launch, the test stops at the first sign-up.

## Review fixes for later
- With the design: separate log in and sign up modes, so password managers offer a new password at sign-up.

## Build order
1. Foundation: git, app skeleton, Supabase tables and rules, login, live link
2. Reserve, account and admin on plain pages, with the test above
3. Bottle alone, tested on a real phone
4. Full landing page, then light unslop
5. Review, launch, save reusable parts

## Known limits
- "One per person" really means one per account. Someone with two email addresses can reserve twice.
- Users cannot cancel a reservation in this version.

## Who does what
We build together, one step at a time.
- **User:** creates the Next.js app and the Supabase project, chooses the design reference, approves each step.
- **Claude:** explains each step, writes code only after a go-ahead.

## Open questions
- Is the name free to use? Not checked. Check before selling anything or buying a domain.
- Product details (size, strength, final scent notes): still to be written.

## Decisions
- 2026-12-28: name is Afterrain.
- 2026-12-28: brief approved. First drop is 90 bottles and opens 7 days after launch.
- 2026-12-28: design reference is Auvane.
- 2026-12-28: plan approved: four scroll scenes, then five calm sections.
- 2026-12-28: bottle shape is the river stone, colours are "dusk". Mood changed from green to violet, and fig leaf became violet leaf.
