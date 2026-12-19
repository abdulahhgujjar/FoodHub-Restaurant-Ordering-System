# Record of AI use

The module allows AI only in an **assistive** role, and its use must be declared. This file is a factual record of what an AI tool did in this project, so that it can be declared accurately.

- **Tool:** Claude (Anthropic), through Claude Code, on 17 December 2026.
- **Starting point:** the FoodHub website as it was before. It had 13 HTML pages, CSS and vanilla JavaScript, and kept all its data in the browser's LocalStorage. It had no server or database.

## What the AI wrote

| Part | Files |
|---|---|
| The whole backend: Express routes, services, Mongoose models, validation, server-side pricing, JWT/bcrypt login with roles, rate limits, WebSocket server, demo seed data, Dockerfile | `backend/` |
| Backend tests: unit tests, and integration tests against a real MongoDB | `backend/tests/` |
| Node.js web server for the frontend container, its tests and its Dockerfile | `frontend/web-server/`, `frontend/Dockerfile` |
| Changes to the existing page scripts so they use the API instead of LocalStorage (details below) | `frontend/public/js/*.js`, `index.html`, `offers.html`, `contact.html` |
| Playwright browser tests | `e2e/` |
| Docker Compose, the GitHub Actions CI/CD workflow, ESLint and Vitest set-up | `docker-compose.yml`, `.github/`, `*config.js` |
| Documentation | `README.md`, `docs/API.md`, this file |

### Changes to the existing pages

- **`js/data.js`** was rewritten. It now loads the menu, categories, coupons, settings and reviews from the API, sends every change to the API, and listens to the WebSocket. Only the cart, favourites, the theme and login tokens stay in LocalStorage.
- **The other scripts** keep their design and features. Only the parts that read or wrote LocalStorage were changed:
  - checkout sends the order to the server;
  - tracking and confirmation load the order from the server;
  - login, registration and profile use the API;
  - the admin dashboard uses the API;
  - reviews and the contact form are saved on the server;
  - live updates arrive over the WebSocket.
- **Wording:** notices on the login, register, admin and contact pages that said data was kept "locally in LocalStorage" were changed so they say what now happens.
- **Folders:** the original files were moved, unchanged apart from the edits above, into `frontend/public/`.

## How it was checked

All of the following was run, and passed, on 17 December 2026:

- ESLint;
- 55 backend tests (about 93% statement coverage) and 7 web server tests;
- 5 Playwright browser tests, both against the local servers and against the three Docker containers;
- a manual look at the pages in a browser.

## What the student should still do

- Read and understand all the code above, so you can explain and defend it in the viva.
- Declare this AI use on the module's Generative AI declaration form.
- The module brief asks for a **React or Angular** frontend. FoodHub's pages are plain HTML/JavaScript and were kept that way on purpose, at the student's request. Check with the module leader whether this is acceptable.
