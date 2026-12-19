# FoodHub – Restaurant Ordering System

A responsive restaurant ordering website. Its pages are written in **HTML5, CSS3 and vanilla JavaScript**. Behind them is a **Node.js / Express REST API**, a **MongoDB** database and **WebSockets** for live updates, and everything runs in three **Docker** containers.

```text
browser ──► web (Node.js web server + FoodHub pages) ──► api (Node.js, Express, ws) ──► mongo (MongoDB)
                       /api/* and /ws are passed on ─┘
```

## Project structure

```text
FoodHub/
├── frontend/
│   ├── public/             # The FoodHub website (13 HTML pages, css/, js/, assets/)
│   │   └── js/data.js      # Talks to the API and the WebSocket; other scripts read data through it
│   ├── web-server/         # Small Node.js server: serves public/, passes /api and /ws to the API
│   └── Dockerfile
├── backend/
│   ├── src/
│   │   ├── routes/         # REST endpoints (Express routers)
│   │   ├── services/       # Business rules (orders, menu, coupons, auth …)
│   │   ├── models/         # Mongoose schemas (MongoDB)
│   │   ├── realtime/       # WebSocket server (live orders, menu changes, inbox)
│   │   ├── utils/          # Validation and server-side price calculation
│   │   ├── seed.js         # Demo data (same menu, coupons and orders the pages had built in)
│   │   └── server.js       # Entry point
│   ├── tests/              # Unit + integration tests (Vitest + Supertest + real MongoDB)
│   └── Dockerfile
├── e2e/                    # Browser system tests (Playwright)
├── docs/                   # API reference, AI-use record
├── docker-compose.yml      # web + api + mongo, with health checks
└── .github/workflows/ci-cd.yml
```

## How to run

### Option 1 – Docker (whole system, one command)

Needs Docker Desktop.

```bash
docker compose up --build
```

Open **http://localhost:8080**. If port 8080 is already used by another project, pick another port:

```bash
WEB_PORT=8081 docker compose up --build        # PowerShell: $env:WEB_PORT=8081; docker compose up --build
```

### Option 2 – Without Docker (for development)

Needs Node.js 22+ and MongoDB running on `localhost:27017`.

```bash
npm run setup      # installs everything
npm run dev        # API on :4000 and website on :8080
```

`npm run db:reset` deletes the data and puts the demo data back.

## Demo accounts and coupons

| Who | Email | Password |
|---|---|---|
| Admin (`admin.html`) | `admin@foodhub.com` | `Admin123` |
| Customer (`login.html`) | `sara@foodhub.com` | `Demo1234` |

You can also register a new customer on `register.html`. Passwords are stored only as bcrypt hashes, and logins use JWT tokens.

Coupons: `FOOD10` (10% off, min Rs. 500), `WEEKEND15` (15%, min Rs. 1,500), `STUDENT20` (20%, min Rs. 800), `FAMILY500` (Rs. 500 off, min Rs. 2,500).

## What the backend does

- **REST API** for 8 MongoDB collections: users, categories, menu items, coupons, orders, reviews, contact messages and settings. Admins have full create/read/update/delete on categories, menu items and coupons, and update orders and settings. See [docs/API.md](docs/API.md).
- **Security:** registration and login with bcrypt and JWT; customer and admin roles; server-side validation of every form, which also blocks NoSQL injection; rate limits on logins and public forms; Helmet security headers.
- **Prices worked out on the server.** The checkout sends only dishes, sizes, add-ons and quantities. The server calculates prices, coupon discounts and the delivery fee from the real menu, so a customer cannot change what they pay.
- **Private orders.** An order can only be seen by an admin, by the customer who placed it, or by the browser that placed it. That browser gets a secret order key, so guests can still track their orders.
- **WebSockets between browsers:**
  - When the kitchen changes an order's status, the customer's tracking and profile pages update at once.
  - New orders and contact messages appear on the admin dashboard straight away.
  - Menu, coupon and settings changes appear on every open page.

## Tests

| Command | What it runs |
|---|---|
| `npm run lint` | ESLint on the backend and frontend |
| `npm test` | 55 backend unit and integration tests (real MongoDB) and 7 web server tests |
| `npm run test:coverage` | The same tests with coverage (backend ≈ 93% of statements) |
| `npm run test:e2e` | 5 Playwright browser tests against the running system (set `E2E_URL` if it is not on port 8080) |

The GitHub Actions workflow runs lint and tests, then starts the containers and runs the browser tests. On `main` it also publishes the Docker images.

## Original feature checklist

1. **Menu & customization (`menu.html`):** search, category and vegetarian filters, sorting, and a dish window for choosing size, add-ons and instructions.
2. **Cart & coupons (`cart.html` and the cart drawer):** change quantities and apply `FOOD10`.
3. **Checkout & confirmation:** Delivery, Takeaway or Dine-in, with a printable and downloadable receipt.
4. **Tracking & admin sync:** open `admin.html` in another browser and change the order's status. `tracking.html` updates live without a reload.
5. **Admin CRUD:**
   - Add, edit and delete dishes, and switch them on or off.
   - Add categories, create coupons and edit settings.
   - Open menu pages update at once.
6. **Dark mode & responsive layout:** moon/sun toggle in the navbar.
