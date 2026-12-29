# SimuLab frontend

React 19 + TypeScript single-page app for SimuLab, built with Vite, Tailwind CSS 4, React Router, TanStack Query, Recharts and the SignalR client. See the [root README](../README.md) for the full stack and how to run everything together.

## Scripts

```bash
npm install
npm run dev       # dev server on http://localhost:5173 (proxies /api and /hubs to the API)
npm test          # Vitest
npm run build     # type-check (tsc -b) + production build
npm run lint      # oxlint
```

The dev server proxies to `http://localhost:5080` by default. Point it at another API with `API_PROXY_TARGET`, for example `API_PROXY_TARGET=http://localhost:5081 npm run dev`.

## Layout

```text
src/
  api/          Typed REST client, endpoints and React Query hooks
  auth/         JWT session and route guards
  realtime/     SignalR connection, live events and telemetry buffers
  components/   UI kit, charts, event feed, downtime classifier
    lesson-widgets/  Markdown renderer, G-code viewer, exercises, diagrams, cutting calculator
  lib/          Formatting, G-code interpreter (twin of the server's) and process model
  simulators/   In-browser simulators (DMS, PLC ladder, population, genetics, predator-prey, enzymes)
  tutorial/     Guided tours over the real screens
  pages/        Route components
```

`src/lib/gcode-fixtures.json` is shared with the backend tests, so the viewer and the server-side grader stay in agreement.
