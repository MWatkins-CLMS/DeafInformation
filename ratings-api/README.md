# App server (ratings + forum)

A small Cloudflare Worker with a D1 (SQLite) database. It serves two things for the app:

- **Star ratings** on the Medicine (病気), School (学校), Event (イベント) and Career (仕事) pages — `src/index.ts`
- **The 困っている forum**, where people post troubles and others answer — `src/forum.ts`
- **Official announcements** for the ニュース page, posted only by the admin — `src/news.ts`

People can use the forum without an account: the app and the website then send an anonymous random device ID. **Star ratings, reviews, events and profile claims need an account** (see **Accounts** below). Signed in, the same ratings and posts follow the person to other devices, in the app and on the website.

## Ratings

An account has one rating per entry, and rating again replaces it. Reading is open to everyone; setting or removing a rating without signing in returns 401 `login_required`. Ratings given anonymously before this rule still count, and move into an account when their device signs up.

| Request | What it does |
|---|---|
| `GET /ratings?deviceId=<id>` | Average, count and your own rating for every rated entry |
| `PUT /ratings/<clinicId>` with `{"deviceId": "<id>", "stars": 1-5}` | Set or change your rating (signed in) |
| `DELETE /ratings/<clinicId>?deviceId=<id>` | Remove your rating (signed in) |

`clinicId` is the `Id` given to each entry in the app: clinics in `DeafInformation/Views/MedicinePage.xaml.cs` (for example `lala-dental`), schools in `SchoolPage.xaml.cs` (always starting `school-`), events in `EventPage.xaml.cs` (`event-`) and work events in `CareerPage.xaml.cs` (`career-`). Despite the name, any page's entries use it, so every `Id` must be unique across all pages. Don't change an `Id` once people have rated it, or its ratings will be lost.

## Forum (困っている)

| Request | What it does |
|---|---|
| `GET /forum/questions?deviceId=&category=&q=&sort=new\|helpful\|unanswered` | List questions (30 at a time; `offset=` for more) |
| `POST /forum/questions` `{deviceId, nickname, category, title, body}` | Ask a question |
| `GET /forum/questions/<id>?deviceId=` | A question with its answers (solved answer first) |
| `POST /forum/questions/<id>/answers` `{deviceId, nickname, body}` | Answer |
| `POST /forum/questions/<id>/accept` `{deviceId, answerId}` | Asker marks the answer that solved it (`null` to un-mark) |
| `POST /forum/votes` `{deviceId, targetType, targetId}` | Toggle 役に立った (helpful) on a question or answer |
| `POST /forum/reports` `{deviceId, targetType, targetId, reason}` | Report a post |
| `DELETE /forum/questions/<id>?deviceId=` / `DELETE /forum/answers/<id>?deviceId=` | Delete your own post |

Categories must match between `CATEGORIES` in `src/forum.ts` and `ForumCategories` in `DeafInformation/Models/Forum.cs`.

**Safety rules (in `src/forum.ts`):**
- A report never hides a post by itself. **ManoLink staff decide** on the website (`#/staff/reports`, `src/reports.ts`), and can restore a post they hid. The same goes for reviews and replies. Staff see the number waiting next to their name.
- A device can post at most **5 questions** and **20 answers per hour** (`MAX_QUESTIONS_PER_HOUR`, `MAX_ANSWERS_PER_HOUR`).
- Deleting your own post hides it rather than erasing it.
- Limits: nickname 30, title 120, body 5000 characters.

## Official announcements (ニュース page)

The app's ニュース page shows official announcements from the site admin — `GET /news` (`src/news.ts`), newest first with pinned posts on top. **The API is read-only:** there is no way to post through it. The admin posts from this folder with a script that writes to the database using their own Cloudflare login, so only people with access to the Cloudflare account can publish.

```powershell
cd ratings-api
npx wrangler login      # first time only

# Post a お知らせ (notice)
npm run news -- --title "年末年始のお知らせ" --body "12月29日から1月3日まで、お問い合わせへの返信をお休みします。"

# Longer text from a UTF-8 file; mark as 重要 and pin it to the top
npm run news -- --title "メンテナンスのお知らせ" --body-file notice.txt --category important --pin

npm run news -- --list        # recent posts with their ids
npm run news -- --hide 3      # take post 3 down (--unhide 3 puts it back)
```

Categories: `important` (重要, red), `notice` (お知らせ, default), `update` (アプリ更新), `event` (イベント). Add `--local` to any command to try it against the local test database (`npm run dev`) instead of the live one.

## Accounts (ログイン / 新規登録, app and website)

`src/auth.ts`, tables in `migrations/0004_create_accounts.sql`. A user name and password. An email address is **optional** and only used for warnings (see Emails below); a forgotten password can't be reset yet.

| Request | What it does |
|---|---|
| `POST /auth/signup` `{username, password, nickname, deviceId, email, check}` | Create an account; returns `{token, user}` |
| `POST /auth/login` `{username, password}` | Sign in; returns `{token, user}` |
| `POST /auth/logout` | Sign out this session |
| `GET /auth/me` | The signed-in user, or 401 |
| `PUT` / `DELETE /auth/email` `{email, password}` | Add or change the address (a confirmation link is sent to it), or remove it |
| `POST /auth/confirm-email` `{token}` | From that link: the address counts from now on |
| `PUT /auth/password` `{password, newPassword}` | Change the password; signs out every other device |
| `GET /auth/options` | `{email, checkKey}`: can an address be added? The bot check's public key, or null while it is off |
| `DELETE /auth/me` `{password}` | Delete the account (posts stay, under their nickname) |

The client sends the token as `Authorization: Bearer <token>`. For ratings and forum requests, the server then **replaces the deviceId with the account's own ID** (`users.owner_id`), so the existing handlers need no changes and the account sees the same ratings and posts on every device. At sign-up the account takes the browser's current device ID as its `owner_id`, so what that browser already rated or posted moves into the account. A device ID that belongs to an account can't be used without signing in (401 `login_required`); the website makes a new anonymous ID when you sign out.

- **Names that sound like ManoLink staff are refused** (`reserved_name`, `src/names.ts`): admin, staff, 公式, 運営, マノリンク and disguised forms. This covers user names, and nicknames at sign-up and on every post and review. Event organisers and claimed profiles only can't use ManoLink's own name. Staff and admins may use them.
- **✓ スタッフ mark:** posts by staff and admins carry it when they choose to post as staff (`asStaff` in the request, a checkbox in the app and website), and always when the name sounds official. Other accounts' `asStaff` is ignored. The mark is stored with the post and stays when its author leaves the staff.
- User names: letters, numbers and `_`, 3–20 characters, not case-sensitive. Passwords: 8–128 characters.
- Passwords are stored as PBKDF2-SHA256 hashes (100,000 rounds, random salt). Only a SHA-256 hash of each session token is stored. Sessions last 30 days.
- **5 wrong passwords** for one user name within 15 minutes block sign-in for that name for 15 minutes (`login_blocks`). People already signed in stay signed in. If the account has a confirmed address, its owner gets a warning email with a link (`#/login?unlock=…`, 24 hours) that lets them sign in during the block; the password is still needed. Deleting the account and changing the address count wrong passwords the same way.
- Error responses carry a `code` (`username_taken`, `bad_login`, `too_many_attempts`, `session_expired`, …) that the website turns into Japanese messages (`docs/js/api.js`).

### Sign-up limits

`src/signup-guard.ts`, table in `migrations/0012_signup_limits.sql`. At most 5 new accounts a day from one network and 200 in all (`too_many_signups`). Networks are stored only as a hash, for 24 hours.

**Bot check:** [Cloudflare Turnstile](https://developers.cloudflare.com/turnstile/). Widget `manolink-signup` (Cloudflare dashboard → Turnstile), public key in `TURNSTILE_SITE_KEY` in `wrangler.jsonc`, its secret stored on the Worker as `TURNSTILE_SECRET`. With the key but no secret, all sign-ups are refused; with an empty key, the check is off (do that for `npm run dev`: `--var TURNSTILE_SITE_KEY:`). If the website moves to another address, change the widget's domain and `TURNSTILE_HOSTNAMES` (and `CheckPage.cs` in the app). The app shows the check in a web view from `docs/app-check.html`.

### Emails

`src/mail.ts`, tables in `migrations/0011_login_blocks_and_email.sql`. Sent through [Resend](https://resend.com). **Off until set up**: the website then doesn't offer to add an address. To turn them on:

1. In Resend, add the domain (a subdomain such as `mail.example.co.jp` leaves the company's normal mail alone) and put the DNS records it shows into the domain's DNS.
2. Put the sender into `MAIL_FROM` in `wrangler.jsonc`, such as `マノリンク <no-reply@mail.example.co.jp>`.
3. Store the API key as a secret: `npx wrangler secret put MAIL_API_KEY`. Never put it into a file that is committed.
4. Deploy. (When uploading through the Cloudflare API instead of wrangler, send `vars` as `plain_text` bindings and `keep_bindings: ["secret_text"]`, or the key is lost.)

At most 3 emails of each kind go to one address per day, and 50 confirmation emails to everyone together.

To test without sending anything: `npx wrangler dev --var MAIL_FROM:test@example.com --var MAIL_API_KEY:test --var MAIL_API_URL:http://localhost:8790/`, with any small server on port 8790 that prints what it gets.

## Events posted on the website (イベントを作る)

`src/events.ts`, table in `migrations/0005_create_events.sql`. Signed-in users post events on the website; they show on the イベント page and map with the app's sample events, and can be rated like them (id `user-event-<n>`).

| Request | What it does |
|---|---|
| `GET /events?deviceId=` | Upcoming events (and ones that started in the last day), soonest first; `mine` marks your own |
| `POST /events` (signed in) | `{title, organizer, categories[], hasInterpreter, startsAt "YYYY-MM-DDTHH:MM" (Japan time), online, prefecture, address, venue, lat, lon, description, url}` |
| `DELETE /events/<n>` (signed in) | The poster removes their own event (hidden, not erased) |

- Categories must match `EventCategories` in the app (`sign-language`, `social`, `cultural`, `experience`).
- No past dates; the map point must be in Japan; links must be http(s). At most 10 events per account per day.
- Limits: title 100, organizer 60, venue 60, address 100, description 2000, URL 300 characters.

## Run it on your PC

```powershell
cd ratings-api
npm install
npm run dev
```

This creates/updates the local database (`migrations/`) and serves the API at `http://localhost:8787`. In Debug builds the app uses this address automatically (the Android emulator uses `10.0.2.2:8787`, which is how it reaches your PC).

## Live on Cloudflare

Deployed on 2026-12-01:

- **API:** https://deafinformation-api.development-37b.workers.dev (Worker `deafinformation-api`)
- **Database:** D1 `deafinformation-db` (Asia-Pacific), both migrations applied
- The app uses this address (`DeployedBaseUrl` in `DeafInformation/Services/ApiClient.cs`). Set `UseLocalServer = true` there to test against `npm run dev` instead, so test posts don't go to the live server.

### Publishing changes

```powershell
cd ratings-api
npx wrangler login      # first time only: opens the browser to sign in to Cloudflare
npm run deploy          # applies any new migrations/*.sql to the live database, then publishes the Worker
```

New database changes go in a new numbered file in `migrations/` (e.g. `0003_....sql`); never edit one that has already been applied.

The free Workers and D1 plans cover this comfortably.

## Limits to know about

- **Anonymous device IDs can be faked.** Reinstalling the app, or calling the API directly with new IDs, counts as a new person for the forum's hourly post limit, votes and reports (reports only queue for staff). Before a wide release, add a Cloudflare rate-limiting rule on `/forum` and `/auth/signup`.
- **One person can make several accounts.** Nothing checks for that yet.
- **Nothing is checked before it appears.** Posts go live immediately and stay until staff act on a report, so someone must check `#/staff/reports` regularly.
- Ratings store only an entry ID, the account's random ID, the stars and a time. Forum posts store what people type plus their nickname and device ID; the app asks people not to post personal details, but it can't stop them.

## Verified profiles (公式プロフィール)

`src/claims.ts`, tables in `migrations/0008_place_claims.sql`. The hospital, school or organiser behind a place claims its profile on the website (`#/place/<id>/claim`), puts a code on its own website, and ManoLink staff decide (`#/staff`). Verified places get a ✓ 公式 mark, an official message, and replies to reviews.

- The code shows that the claimant controls the website, not that the website belongs to the place. **Staff must check that** before approving.
- Without the website check, contact the place through contact details you found yourself (not ones the claimant gave) and ask for the code.
- Staff can't decide their own claims, so keep at least two staff accounts if staff also run places.

## Roles (staff and admin)

`src/staff.ts`, column `users.role`: `user`, `staff` or `admin`. Each can do everything the one before it can.

- **Staff** decide reports and profile claims.
- The **admin** also adds and removes staff, on the website (`#/staff/members`). The change works at once. The removal form lists everything that person posted, so the admin can hide what shouldn't stay; former staff remain listed for this.
- An admin can only be made or removed in the database, with your own Cloudflare login. Check first that the account exists and belongs to that person:

```powershell
npx wrangler d1 execute deafinformation-db --remote --command "UPDATE users SET role = 'admin' WHERE username = 'their_user_name'"
```
