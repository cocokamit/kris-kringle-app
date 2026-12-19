# Kris Kringle App: Proposal

**Status:** Draft for review. No code has been written yet.
**Stack:** React (Vite + TypeScript) frontend, Supabase backend (Postgres + server functions), free static hosting.

---

## 1. The idea in one paragraph

An organizer creates an event and shares one invite link. Each person opens it, enters their name and wishlist, and gets a private link of their own. When everyone has joined, the organizer presses **Draw**. The server shuffles everyone and gives each person a festive **codename** (for example *"Jolly Snowman"*). Each person then sees **who they are buying for by codename only**, along with that person's wishlist. Nobody knows who is behind any codename until the **reveal on the party date**.

---

## 2. Your question: how do we keep it anonymous?

Normal Kris Kringle hides only **who is giving**. You also want to hide **who is receiving**, meaning whose wishlist it is. The plan does both.

### 2.1 Codenames hide both sides

| Who | Knows | Does NOT know |
|---|---|---|
| **Giver** (Anna) | Her recipient's codename "Jolly Snowman" and its wishlist | That "Jolly Snowman" is Ben |
| **Receiver** (Ben) | His own codename "Jolly Snowman" | That Anna is buying for him |
| **Organizer** | Who has joined and who has finished their wishlist | Any wishlist, any codename, any pairing |
| **Everyone** | Party date, budget | Anything else, until the reveal |

**At the party:**
1. Each person wraps their gift and writes the **recipient's codename** on the tag ("To: Jolly Snowman").
2. Gifts go on one table, unlabeled by name.
3. The app's **Reveal** page unlocks at the party time. Codenames flip one by one: *"Jolly Snowman is… Ben! His Kris Kringle was… Anna!"*
4. Each person picks up the gift with their own codename on it.

### 2.2 The app enforces it, not trust

Hiding things in the user interface is not enough, because anyone can open the browser dev tools. So the rules are enforced on the **server**:

- **The draw runs on the server**, never in someone's browser. Nobody, not even the organizer, ever downloads the full list of pairings.
- **Database rules (Row Level Security)** block all direct reads of the wishlist and pairing tables. The only way in is a server function that takes your personal secret link and returns **only your own** assignment: your codename, your recipient's codename, and their wishlist.
- **The reveal is locked by time on the server.** The reveal function refuses to answer before the party date, whoever asks. Changing your phone's clock does nothing.
- **The organizer dashboard** shows only names and ✅/⏳ status. It never shows wishlists or codenames, so the organizer can play too.

### 2.3 Remaining leaks and how we handle them

| Leak | Mitigation |
|---|---|
| **The wishlist itself gives the person away** ("size 12 shoes", "something for my cat Mochi") | A tip on the wishlist form: *"Don't write anything only you would say."* The app also warns you if your wishlist contains any participant's name. Sizes go in a separate "sizes / notes" field with the same tip. |
| **The giver needs to ask a question** ("What color?") | Optional **anonymous Q&A**: the giver sends a question to "Jolly Snowman", and the receiver answers without seeing who asked. Neither side's identity is exposed. |
| **The organizer is also the database owner**, so they could look in the Supabase dashboard | **Level 1 (default):** the app hides everything, and you promise not to look in the database. **Level 2 (optional hardening):** names are stored separately from wishlists and codenames. The link between them is encrypted with a key held only by the reveal function. Peeking would take a deliberate effort to cheat, not one accidental click. |
| **People compare screens** | Nothing to do here. That's on the players 🙂 |

---

## 3. Shuffle rules

- **Nobody draws themselves.**
- **No mutual pairs** (A→B and B→A) when there are 3 or more players. We use one big loop (Sattolo's algorithm): A→C→E→B→D→A. This also makes the reveal fun, because it runs as a chain.
- **Optional exclusions:** "Don't pair couples or housemates." The server retries the shuffle until every rule holds.
- **Unique codenames** are built from adjective + holiday noun lists (≈1,000 combos), for example *Twinkling Reindeer*, *Cozy Gingerbread*, *Sparkly Penguin*.
- **Once drawn, the event is locked.** Late joiners need the organizer to explicitly **re-draw**, and only if nobody has opened their assignment yet. Otherwise people would already know a codename.

---

## 4. How people receive their match

The simplest option that works anywhere is the **personal secret link**:
- When you join, the app gives you a private link like `…/me/7f3k-9xq2…` and asks you to set a 4-digit PIN.
- You bookmark the link or send it to yourself. The app has "Copy link" and "Send to my email" buttons.
- After the draw, you open the same link to see your match.
- The organizer can post *"The draw is done! Open your link 🎁"* in the group chat.

**Optional add-on, automatic emails:** when the draw happens, a server function emails every participant ("You've got your Kris Kringle!"). This needs a free email provider account (for example Resend) and a sender address. Supabase's built-in email is rate-limited to a few emails an hour, so it can't send to a whole group at once.

---

## 5. Screens

1. **Create event** (organizer): event name, budget, party date and time, sign-up deadline, organizer PIN. You get two links: the **invite link** to share and a private **admin link**.
2. **Join** (invite link): your name, an optional email, wishlist items (3–5 items, each with an optional shop link), sizes/notes, and a PIN. You then get your private link.
3. **Organizer dashboard**: list of who joined, wishlist ✅/⏳, a "Nudge" text you can copy, exclusions setup, and the **Close sign-ups & Draw** button.
4. **My Kris Kringle** (private link + PIN):
   - Before the draw: edit your wishlist, and see a countdown to the draw.
   - After the draw: *"Your codename is **Cozy Gingerbread** (keep it secret!)"* and *"You're buying for **Jolly Snowman**"*, with their wishlist, the budget, a countdown to the party, and the anonymous Q&A.
5. **Reveal** (party date): a big-screen mode for the TV or projector. Tap to flip each codename and walk the gift chain.

---

## 6. Technical design

**Frontend:** React + Vite + TypeScript, React Router, Tailwind CSS, mobile-first (most people will open it on their phones). Festive but clean styling, with confetti on the reveal.

**Backend: Supabase**
```
events          id, name, budget, party_at, signup_deadline, admin_pin_hash, status (open|drawn|revealed)
participants    id, event_id, display_name, email?, token_hash, pin_hash, joined_at
wishlists       participant_id, items (json), notes, updated_at        -- no direct read access
assignments     event_id, giver_id, receiver_id, giver_codename, receiver_codename   -- no direct read access
exclusions      event_id, participant_a, participant_b
messages        event_id, from_id, to_id, body, created_at             -- anonymous Q&A
```
- **Row Level Security** is on for every table. The browser can't read `wishlists`, `assignments` or `messages` directly.
- **Server functions** (Postgres `security definer` RPCs or Edge Functions):
  - `create_event`, `join_event`, `update_my_wishlist`
  - `admin_status(admin_token)`: names and statuses only
  - `run_draw(admin_token)`: shuffle, assign codenames, lock the event
  - `my_assignment(token, pin)`: only your own data
  - `reveal(event_id)`: returns the full chain **only if `now() >= party_at`**
- **Secrets:** links contain long random tokens. We store only their **hashes**, so a database leak doesn't give anyone working links. PINs are hashed too, and repeated wrong guesses are rate-limited.

**Hosting:** the static frontend goes on Vercel, Netlify or GitHub Pages (free). The backend uses the Supabase free tier, which is plenty for a party.

---

## 7. Build plan (phases)

| Phase | What | Result |
|---|---|---|
| **1. Core** | Create event, join, wishlist, private link + PIN, organizer dashboard | People can sign up |
| **2. Draw** | Server shuffle (no self, no pairs, exclusions), codenames, My Kris Kringle page | People get their matches |
| **3. Reveal** | Time-locked reveal page with big-screen mode and animation | Party-ready |
| **4. Extras** | Anonymous Q&A, name-in-wishlist warning, email notifications, Level 2 hardening | Polish |

Phases 1–3 make a complete, usable app. Phase 4 is optional.

---

## 8. Questions for you before building

1. **Double-blind:** should givers see only the recipient's **codename** (my assumption), or also their real name?
2. **Delivery:** are **personal links** shared via group chat enough, or do you want **automatic emails** (needs a free Resend account)?
3. **Exclusions:** do you need "don't pair these people" (couples, housemates)?
4. **Organizer:** will you, the organizer, also be playing? If so, should I include the Level 2 hardening so even you can't peek?
5. **Backend:** this environment can reach a Supabase project. Should I use that one, or will you create a new one?
6. **Group size and date:** roughly how many people, and when is the party? This decides whether we need email and how much polish fits in the time.
7. **Extras:** do you want the anonymous Q&A?
