# Afterrain

**Current phase:** 3. Plan (waiting for approval)
**Process:** the `site-playbook` skill

## Brief
- **What it is:** a made-up perfume brand selling one limited-edition scent. A practice project, and the source of our first reusable parts.
- **Visitor:** someone who likes limited drops and wants a bottle before they run out.
- **Main action:** reserve a bottle, one per person.
- **Look:** wet glass, droplets, grey-green light that warms as you scroll.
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
| `/reset-password` | Set a new password from an emailed link |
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
- **Mood:** wet, quiet, green.
- **Reference:** not chosen. The user picks from the motionsites examples.
- **Signature:** the giant word AFTERRAIN seen through wet glass.

### The scroll (draft, depends on the reference)
| Scene | Bottle | Page says |
|---|---|---|
| 1. Rain | Upright, covered in drops, cool grey-green light, AFTERRAIN bending behind it | What it is, countdown, reserve button |
| 2. The scent | Turns slowly while drops run down | Wet stone, fig leaf, vetiver |
| 3. The clearing | Rain stops, light warms, liquid glows | 90 bottles, made once |
| 4. The drop | Settles to one side | Live count, countdown, reserve button |

- Headlines, count and buttons are real HTML. Text the glass bends is also in the HTML for screen readers.
- Phones get their own layout: bottle on top, text below, fewer drops.
- A still picture shows while the 3D loads, and stays if 3D is unavailable.
- The live count refreshes every 10 seconds.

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
- Which design reference?
- Is the name free to use? Not checked. Check before selling anything or buying a domain.
- Supabase project: not created yet.

## Decisions
- 2026-12-28: name is Afterrain.
- 2026-12-28: brief approved. First drop is 90 bottles and opens 7 days after launch.
