# App server (ratings + forum)

A small Cloudflare Worker with a D1 (SQLite) database. It serves two things for the app:

- **Star ratings** on the Medicine (病気), School (学校), Event (イベント) and Career (仕事) pages — `src/index.ts`
- **The 困っている forum**, where people post troubles and others answer — `src/forum.ts`

The app sends an anonymous random device ID (made on first launch) instead of any login.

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
