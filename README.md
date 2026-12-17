# QuizHub - Quiz Management System

Admin panel + user panel. Vanilla JS frontend, Node/Express REST API, MongoDB Atlas.

## Run locally
```bash
cd backend
cp .env.example .env        # fill in MONGODB_URI, JWT_SECRET, ADMIN_PASSWORD
npm install
npm run setup-db            # collections, indexes, admin account, sample quiz (safe to re-run)
npm run dev                 # http://localhost:5000  (also serves ../frontend in development)
npm test                    # end-to-end tests (in-memory MongoDB, no Atlas needed)
```
Open http://localhost:5000, choose **Admin** (username + password) or **User** (username + full name).
If you serve `frontend/` from another static server (e.g. Live Server on :5500), add that origin to `FRONTEND_URL`; `config.js` points to `http://localhost:5000/api` automatically.

## Environment variables (`backend/.env`, never committed)
| Variable | Purpose |
|---|---|
| `PORT` | API port (default 5000) |
| `NODE_ENV` | `development` / `production` |
| `MONGODB_URI` | Atlas connection string (backend only) |
| `MONGODB_DB_NAME` | Database name (default `quiz_management`) |
| `JWT_SECRET` | Long random string (>= 32 chars in production) |
| `JWT_EXPIRES_IN` | Token lifetime, e.g. `1d` |
| `FRONTEND_URL` | Comma-separated allowed CORS origins |
| `ADMIN_USERNAME` / `ADMIN_PASSWORD` | Initial admin created by `setup-db` |

## MongoDB Atlas setup
1. Create a free cluster at cloud.mongodb.com.
2. **Database Access** -> add a database user with a strong password (readWrite on your database is enough).
3. **Network Access** -> add the IP of your host. Render/Railway use changing outbound IPs, so you may need `0.0.0.0/0`; if so, rely on a strong DB password and a dedicated least-privilege user, and understand the exposure.
4. **Connect -> Drivers** -> copy the `mongodb+srv://...` string, put your password in, set it as `MONGODB_URI` (URL-encode special characters in the password).
5. Run `npm run setup-db` once.

## Deploy
**Backend (Render):** New Web Service from the repo, root dir `backend` (or use `render.yaml`), set `MONGODB_URI`, `JWT_SECRET`, `FRONTEND_URL` (your Netlify URL, no trailing slash), `ADMIN_PASSWORD`, `NODE_ENV=production`. Run `npm run setup-db` once (Render shell or locally with the production URI).
**Frontend (Netlify):** publish the `frontend/` directory. Edit `PRODUCTION_API_URL` in `frontend/assets/js/config.js` to `https://<your-backend>/api`.
**CORS:** only origins listed in `FRONTEND_URL` are allowed.

## Design notes
- **Randomisation:** on attempt start the server Fisher-Yates-shuffles questions and each question's options (crypto RNG), stores `questionOrder`/`optionOrder` on the attempt, and always returns that stored order afterwards. Answers use question/option IDs, never positions.
- **Timer/scoring:** `expiresAt` is stored server-side; the client countdown is aligned to server time. Answers after expiry (+5s grace) are rejected and the attempt is auto-finalised. Scoring happens only on the server; correct answers are never sent before submission. Submission is idempotent and race-safe (atomic status flip).
- **Limits:** a partial unique index allows one in-progress attempt per user/quiz; `maxAttempts` is enforced on start.
- **Question locking:** once a quiz has attempts, its questions can't be edited, so results stay consistent.
- **User login** (username + full name) is identity verification only, not secure authentication. If a `passwordHash` is stored on a user, the login already requires a password, so PIN/password support can be added later.
- **Leaderboard:** best attempt per user per quiz; higher score first, then shorter time; exact ties share a rank.
- Transactions are not used; the atomic operations above provide the needed guarantees on any Atlas tier.
