# iGrade — Academic Performance Analytics Portal

**iGrade** is a web-based academic workspace designed for teachers and authorized academic personnel of MSUN-IDS. It brings student records, class management, grade recording, performance summaries, academic risk monitoring, and reporting into one interface.

## Application modules

- **Overview** — academic summaries and recent workspace activity.
- **Students** — student profiles and academic records.
- **Classes & Subjects** — class organization and subject assignments.
- **Gradebook** — assessment entry and grade summaries.
- **Performance Analytics** — class and student performance indicators.
- **Risk Monitoring** — advisory indicators for teacher review.
- **Reports** — downloadable academic summaries.
- **Administration** — account information and activity review for authorized roles.

## Technology

- Vite and TypeScript for the frontend development environment.
- HTML, CSS, and JavaScript for the portal interface and workspace behavior.
- Node.js and Express for the authentication API.
- bcrypt for password hashing and JSON Web Tokens delivered through an HttpOnly session cookie.

## Run locally

Requirements: Node.js 20 or later.

1. Copy `.env.example` to `.env`.
2. Set a private `JWT_SECRET` containing at least 32 characters.
3. Set `IGRADE_DEMO_PASSWORD` to a password containing at least 10 characters.
4. Install dependencies and start the application:

```bash
npm install
npm run dev
```

Open `http://localhost:5173`. The Express API runs on port `4000`. The frontend development server forwards `/api` requests to the API. To create a production frontend bundle, run `npm run build`; the output is written to `dist/`.

## Initial accounts

On its first start, the API initializes the following accounts. The password for these accounts is the value configured in `IGRADE_DEMO_PASSWORD`.

| Role | Email |
|---|---|
| Teacher | `teacher1@msun.ids` |
| Teacher | `teacher2@msun.ids` |
| Teacher | `teacher3@msun.ids` |
| Academic Head | `head1@msun.ids` |
| Academic Head | `head2@msun.ids` |
| Academic Head | `head3@msun.ids` |
| Administrator | `admin1@msun.ids` |
| Administrator | `admin2@msun.ids` |
| Administrator | `admin3@msun.ids` |

Change the initial password and use a unique, private JWT secret before any shared deployment. Never commit `.env` or real student information.

## Authentication API

| Method | Endpoint | Purpose |
|---|---|---|
| `POST` | `/api/auth/login` | Authenticate an account and create a session. |
| `GET` | `/api/auth/me` | Retrieve the current authenticated account. |
| `POST` | `/api/auth/logout` | End the current session. |
| `GET` | `/api/users` | Retrieve account information for an administrator. |
| `GET` | `/api/health` | Check API availability. |

## Implementation status

Authentication is handled by the Express API. The academic workspace modules currently use browser local storage and illustrative records; they are not yet connected to a centralized academic database. Grade calculations, risk indicators, and reports should therefore be treated as a working project implementation rather than an approved production academic record service. The risk indicators are advisory and do not make academic decisions.

The project proposal identifies a centralized MySQL data layer and a prediction service as part of the intended system architecture. Those components require their own implementation and validation before the application can be considered a fully integrated production system.
