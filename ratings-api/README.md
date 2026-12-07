# App server (ratings + forum)

A small Cloudflare Worker with a D1 (SQLite) database. It serves two things for the app:

- **Star ratings** on the Medicine (病気), School (学校), Event (イベント) and Career (仕事) pages — `src/index.ts`
- **The 困っている forum**, where people post troubles and others answer — `src/forum.ts`
- **Official announcements** for the ニュース page, posted only by the admin — `src/news.ts`

The app sends an anonymous random device ID (made on first launch) instead of any login. The website can also sign in to an account (see **Accounts** below), so the same ratings and posts follow the person to other devices.

## Ratings

A device has one rating per entry, and rating again replaces it, so the average counts each device once.

| Request | What it does |
|---|---|
| `GET /ratings?deviceId=<id>` | Average, count and this device's own rating for every rated entry |
| `PUT /ratings/<clinicId>` with `{"deviceId": "<id>", "stars": 1-5}` | Set or change this device's rating |
| `DELETE /ratings/<clinicId>?deviceId=<id>` | Remove this device's rating |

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
- A post is hidden once **3 different devices** report it (`REPORTS_TO_HIDE`). Hidden posts stay in the database (`hidden = 1`) so they can be reviewed or restored.
- A device can post at most **5 questions** and **20 answers per hour** (`MAX_QUESTIONS_PER_HOUR`, `MAX_ANSWERS_PER_HOUR`).
- Deleting your own post hides it rather than erasing it.
- Limits: nickname 30, title 120, body 5000 characters.

To see reported posts during development:

```powershell
npx wrangler d1 execute deafinformation-db --local --command "SELECT target_type, target_id, COUNT(*) AS reports, GROUP_CONCAT(reason) FROM forum_reports GROUP BY 1, 2"
```

(Use `--remote` instead of `--local` for the deployed database.)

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

## Accounts (website ログイン / 新規登録)

`src/auth.ts`, tables in `migrations/0004_create_accounts.sql`. A user name and password — **no email address is stored**, so there is no password reset yet.

| Request | What it does |
|---|---|
| `POST /auth/signup` `{username, password, nickname, deviceId}` | Create an account; returns `{token, user}` |
| `POST /auth/login` `{username, password}` | Sign in; returns `{token, user}` |
| `POST /auth/logout` | Sign out this session |
| `GET /auth/me` | The signed-in user, or 401 |
| `DELETE /auth/me` `{password}` | Delete the account (posts stay, under their nickname) |

The client sends the token as `Authorization: Bearer <token>`. For ratings and forum requests, the server then **replaces the deviceId with the account's own ID** (`users.owner_id`), so the existing handlers need no changes and the account sees the same ratings and posts on every device. At sign-up the account takes the browser's current device ID as its `owner_id`, so what that browser already rated or posted moves into the account. A device ID that belongs to an account can't be used without signing in (401 `login_required`); the website makes a new anonymous ID when you sign out.

- User names: letters, numbers and `_`, 3–20 characters, not case-sensitive. Passwords: 8–128 characters.
- Passwords are stored as PBKDF2-SHA256 hashes (100,000 rounds, random salt). Only a SHA-256 hash of each session token is stored. Sessions last 30 days.
- After 10 wrong passwords for one user name in 15 minutes, sign-in for that name is refused until the 15 minutes pass.
- Error responses carry a `code` (`username_taken`, `bad_login`, `too_many_attempts`, `session_expired`, …) that the website turns into Japanese messages (`docs/js/api.js`).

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

- **Anonymous device IDs can be faked.** Reinstalling the app, or calling the API directly with new IDs, counts as a new person — for ratings, for the hourly post limit, and for reports (someone could hide a post with 3 fake IDs). Before a wide release, add a Cloudflare rate-limiting rule on `/ratings` and `/forum`, and plan for a person to review reports (or add sign-in).
- **Nothing is checked before it appears.** Posts go live immediately; the report button is the only moderation.
- Ratings store only an entry ID, a random device ID, the stars and a time. Forum posts store what people type plus their nickname and device ID; the app asks people not to post personal details, but it can't stop them.
