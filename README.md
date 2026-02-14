# GrafanaScheduleTool

Schedule automated PDF and CSV reports from Grafana dashboards with delivery via email or SFTP. Manage jobs across multiple Grafana instances from a single web interface.

## Features

- **Report types**: Export dashboards as PDF snapshots or panel data as CSV
- **Flexible scheduling**: Cron-based schedules (daily, weekly, custom expressions)
- **Delivery methods**: Email (SMTP) and SFTP upload
- **Multi-Grafana support**: Connect multiple Grafana instances; dashboards are discovered automatically
- **Job management**: Create, edit, toggle, and delete scheduled jobs
- **Retry logic**: Automatic retries with exponential backoff on failures
- **Role-based auth**: Admin and Creator roles with JWT authentication
- **Dark/Light theme**: System-aware theme toggle

## Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | React 19, Vite 7, Tailwind CSS, Radix UI |
| Backend | Node.js, Express |
| Database | MySQL (via Prisma ORM) |
| Auth | JWT, bcrypt, httpOnly cookies |
| Export | Puppeteer (PDF), Grafana Data Source API (CSV) |
| Deployment | Docker, Nginx |

## Prerequisites

- **Node.js** 18+ (for local development)
- **Docker & Docker Compose** (for production deployment)
- **MySQL** 8+
- Grafana instance(s) with API access

## Quick Start (Docker)

1. **Clone and configure**

   ```bash
   git clone https://github.com/your-username/GrafanaScheduleTool.git
   cd GrafanaScheduleTool
   cp env.production .env
   ```

2. **Edit `.env`** with your values:
   - `DATABASE_URL` – MySQL connection string
   - `GRAFANA_URL`, `GRAFANA_USER`, `GRAFANA_PASSWORD` – primary Grafana
   - `GRAFANA2_URL`, `GRAFANA2_USER`, `GRAFANA2_PASSWORD` – (optional) second Grafana
   - `SMTP_*`, `FROM_EMAIL` – for email delivery
   - `JWT_SECRET` – strong random secret

3. **Start services**

   ```bash
   ./docker-run.sh start
   ```

4. **Open** `http://localhost:5173` (or `NGINX_PORT` from `.env`)

5. **Create admin user** (first run)

   ```bash
   docker-compose -f docker-compose.prod.yml exec backend npm run create-admin
   ```

## Local Development

### Backend

```bash
cd Backend
cp ../env.production .env
# Edit .env – set DATABASE_URL, GRAFANA_*, SMTP_*, etc.
npm install
npx prisma generate
npx prisma db push   # or: npx prisma migrate dev
npm run create-admin # create first admin user
npm run dev
```

Backend runs at `http://localhost:3001`.

### Frontend

```bash
cd Frontend
npm install
# Set VITE_BACKEND_URL=http://localhost:3001/api for local backend
npm run dev
```

Frontend runs at `http://localhost:5173`.

### Database migrations

```bash
cd Backend
npx prisma migrate dev
```

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URL` | Yes | MySQL connection string |
| `JWT_SECRET` | Yes | Secret for JWT signing |
| `GRAFANA_URL` | Yes | Primary Grafana base URL |
| `GRAFANA_USER` | Yes | Grafana API user |
| `GRAFANA_PASSWORD` | Yes | Grafana API password |
| `GRAFANA2_URL` | No | Secondary Grafana URL |
| `GRAFANA2_USER` | No | Secondary Grafana user |
| `GRAFANA2_PASSWORD` | No | Secondary Grafana password |
| `SMTP_HOST` | Yes* | SMTP host (for email delivery) |
| `SMTP_PORT` | Yes* | SMTP port (e.g. 587) |
| `SMTP_USER` | Yes* | SMTP username |
| `SMTP_PASS` | Yes* | SMTP password / app password |
| `FROM_EMAIL` | Yes* | Sender email address |
| `TIMEZONE` | No | e.g. `Europe/Istanbul` |
| `COOKIE_SECURE` | No | `true` for HTTPS, `false` for HTTP |
| `NGINX_PORT` | No | Port for Nginx (default: 5173) |

\* Required if using email delivery.

## Project Structure

```
├── Backend/                 # Express API
│   ├── src/
│   │   ├── controllers/     # cronController, csvController, pdfController, etc.
│   │   ├── middlewares/     # auth, validation
│   │   ├── routes/          # pdfRoutes, userRoutes
│   │   ├── utils/           # grafana_csv, grafana_pdf, discovery
│   │   └── config/
│   ├── prisma/
│   │   └── schema.prisma
│   └── output/              # Generated PDF/CSV files
├── Frontend/                # React + Vite
│   └── src/
│       ├── components/
│       ├── pages/
│       ├── hooks/
│       └── lib/
├── nginx/                   # Reverse proxy config
├── docker-compose.prod.yml
├── docker-run.sh            # Start/stop/logs helpers
└── env.production           # Environment template
```

## Docker Commands

```bash
./docker-run.sh start    # Build and start
./docker-run.sh stop     # Stop services
./docker-run.sh logs     # Follow logs
./docker-run.sh status   # Container status
./docker-run.sh migrate  # Run migrations
./docker-run.sh help     # Show all commands
```

## API Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/health` | No | Health check |
| GET | `/cron/health` | No | Scheduler status |
| POST | `/jobs` | Yes | Create job |
| GET | `/jobs/search/:term` | Yes | List/search jobs |
| GET | `/jobs/:id` | Yes | Get job |
| PUT | `/jobs/:id` | Yes | Update job |
| DELETE | `/jobs/:id` | Yes | Delete job |
| PUT | `/jobs/:id/toggle` | Yes | Enable/disable job |
| PUT | `/jobs/:id/email-config` | Yes | Update email config |
| PUT | `/jobs/:id/sftp-config` | Yes | Update SFTP config |

## Configuration Notes

- **Docker & Grafana**: If Grafana runs on the host, use `host.docker.internal` for `GRAFANA_URL` (e.g. `http://host.docker.internal:3000`).
- **CSV export**: Needs a valid `panelId` for the target table/stat panel in the dashboard.
- **PDF export**: Uses Puppeteer; Chromium is provided in the Docker image.
- **Time ranges**: Supports Grafana-style ranges (e.g. `now-7d`, `now-24h`).

## Troubleshooting

| Issue | Suggestion |
|-------|------------|
| Jobs not running | Check `/cron/health`; ensure `isActive` is true and cron expression is valid |
| PDF generation timeout | Increase `NAVIGATION_TIMEOUT`; verify Grafana is reachable from backend |
| CSV "Panel not found" | Use the correct `panelId` from the dashboard panel JSON/settings |
| Login fails | Ensure `COOKIE_SECURE=false` when using HTTP (no TLS) |
| SMTP errors | Use an app password for Gmail; verify host, port, and credentials |

## License

MIT
