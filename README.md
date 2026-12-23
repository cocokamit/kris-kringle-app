# Kris Kringle

A secret Kris Kringle where everyone gets a codename. You shop for a codename and its wishlist, never a name. Who's who is revealed at the party.

- **One invite link.** Everyone joins with their name and a wishlist, and gets a private link of their own.
- **Draw.** The organizer presses Draw. Everyone is put in one random loop, so nobody gets themselves and no two people get each other. Each person gets a unique codename like *Jolly Snowman*.
- **Shop for a codename.** Each person sees their recipient's codename and wishlist, and their own codename. Gifts are tagged "To: Jolly Snowman".
- **Anonymous Q&A.** Givers can ask their recipient questions ("What size?") without either side learning who the other is.
- **Reveal.** At party time the reveal page unlocks and flips each codename back into a name, along with who gave to whom.

The organizer can play too. The organizer page shows only who joined and their progress, never wishlists, codenames or pairs. Everyone else sees only how many people have joined, not who.

## How anonymity is enforced

All of it is enforced on the server, not just hidden in the page:

- The tables live in a private `kk` schema that the Supabase API does not expose. The browser can only call the `kk_*` functions, and each one checks a secret link token and returns only what that person may see.
- Wishlists, codenames, pairings and messages are **encrypted in the database** with a random key per group. Anyone browsing the Supabase Table Editor, including you, sees only ciphertext.
- Secret links are stored only as SHA-256 hashes.
- The draw runs inside the database, and the full pairing never reaches a browser.
- The reveal is locked by the **database clock**, so changing a device's date does nothing. After the draw, the party time can only be moved **later**, so nobody can pull the reveal forward to peek.
- The draw can be undone only while nobody has opened their match yet.
- Routes use `#` hashes, so private tokens never reach the web server's logs.

One honest limit: whoever owns the Supabase project could still decrypt the data with deliberate SQL. The app makes sure nobody sees anything by accident.

## Setup

### 1. Set up the database
The app can share a Supabase project with other apps. It only adds a private `kk` schema and 12 `public.kk_*` functions, and never touches other tables.

1. In your Supabase project, open **SQL Editor** and run each file in [`supabase/migrations`](supabase/migrations) in order, oldest first: paste its contents and click **Run**.
2. Optional: run [`supabase/smoke_test.sql`](supabase/smoke_test.sql). It creates a throwaway group, checks it, deletes it, and ends with "Smoke test passed".
3. Open **Project Settings → API keys**. Copy the **Project URL** and the **anon / publishable** key. Both are meant to be public.

### 2. Publish the site on GitHub Pages
1. Put your Project URL and anon/publishable key in [`.env.production`](.env.production) and commit it. Both values are meant to be public.
2. Open `https://github.com/<your-github-username>/kris-kringle-app/settings/pages`. Under **Build and deployment**, open the **Source** dropdown and choose **GitHub Actions**. This is a one-time setting.
3. Push to the default branch, or re-run the latest **Deploy to GitHub Pages** run on the Actions tab.

The site is then live at `https://<your-github-username>.github.io/kris-kringle-app/`.

Any static host works too (Netlify, Vercel, Cloudflare Pages). Run `npm run build` with the two variables set and upload `dist/`.

## Using it
The site has a step-by-step **player guide** with screenshots at `#/guide` (for example `https://<your-github-username>.github.io/kris-kringle-app/#/guide`). It's linked from the join page, every player's page and the home page, and the organizer page has a copy button for it. It comes in English, Taglish, Tagalog and Bisaya: add `?lang=taglish`, `?lang=tl` or `?lang=ceb` to open a language directly (for example `#/guide?lang=ceb`). The screenshots in `public/guide/` use made-up sample data.

1. Open the site and click **Start a group**. Save the organizer link it gives you.
2. Share the invite link. If you're playing, join with it yourself.
3. When everyone is in, click **Draw names** on the organizer page, then tell the group to open their private links.
4. At the party, open the reveal link on a TV.

**Lost links.** Someone who lost their private link opens the invite link and taps **I lost my private link**, types their name and gets a 4-digit code. Their request shows up at the top of the organizer page. Check the code with them, then tap **Give new link**: their phone opens their page by itself, with the same match, wishlist and messages. The organizer never sees the new link, and the old one stops working and says it was replaced, so nobody's link can be swapped quietly.

## Removing it
When you no longer need the app, run [`supabase/uninstall.sql`](supabase/uninstall.sql) in the SQL Editor. It permanently deletes every Kris Kringle group, wishlist and message, along with the `kk` schema and the `kk_*` functions. Nothing else in the project is touched. If you set the app up from a Supabase notebook, the notebook **Kris Kringle: UNINSTALL** does the same thing, and shows what will be deleted first.

To take the website down too, go to **Settings → Pages** in this repository and click **Unpublish site**, or delete the repository.

## Local development
```bash
cp .env.example .env.local   # fill in your Supabase URL and key
npm install
npm run dev
```

### Database tests
`supabase/tests/kris_kringle_test.sql` runs the whole flow as the `anon` role: access rules, the draw rules, the time lock, and messages. To run it on a scratch Postgres with Supabase-style roles:
```bash
psql -c "create role anon nologin; create role authenticated nologin;"   # once per server
createdb kk_test
psql -d kk_test -c "create schema extensions; grant usage on schema extensions to anon, authenticated;"
for f in supabase/migrations/*.sql; do psql -d kk_test -f "$f"; done
psql -d kk_test -f supabase/tests/kris_kringle_test.sql   # ends with "ALL TESTS PASSED"
psql -d kk_test -f supabase/tests/lost_link_test.sql      # ends with "LOST LINK TESTS PASSED"
```
Never run the test file against your real project: it creates sample groups.
