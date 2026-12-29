# Noskrien Ziemu

Noskrien Ziemu is a React and TypeScript application for exploring and comparing
Noskrien Ziemu race results. The application uses Cloudflare Pages Functions
and Cloudflare D1 for its API and database.

## Features

- Search participants by name and race category.
- View the complete history of a single participant.
- Compare two to five participants across races shared by all selected
  participants.
- Compare total results, pace, points, and absolute ranking.
- Display race metadata including age group, points, group place, and overall
  place.
- Use color-coded participant tags and responsive charts.

For a single participant, the chart shows the participant's complete history.
For multiple participants, only races attended by everyone are shown.

## Development

Install dependencies:

```bash
npm install
```

Start the frontend:

```bash
npm run dev
```

Start the full local frontend and Pages API stack:

```bash
npm run build && (npx wrangler pages dev dist --port 8787 --ip 0.0.0.0 --show-interactive-dev-session=false &) && npm run dev -- --host 0.0.0.0
```

This runs the local Pages Functions/D1 API on port `8787` and the Vite
frontend on port `5173`. The Vite development server proxies `/api` requests
to the local API.

The same setup can be started in two terminals:

Terminal 1 — local Pages Functions and D1 API:

```bash
npm run dev:api
```

Terminal 2 — Vite frontend:

```bash
npm run dev -- --host 0.0.0.0
```

Build the application:

```bash
npm run build
```

Run tests:

```bash
npm test
```

## Local D1 database

The project is configured to use a local D1 database for development. These
commands do not connect to the production database:

```bash
npm run db:reset:local   # Recreate the local schema and import all data
npm run db:sync:local    # Normalize and sync data to local D1
```

`db:reset:local` is destructive for the local database. It drops and recreates
the local schema before importing the data.

## Data pipeline

The pipeline processes race data in four stages:

```text
Raw JSON → Normalize → Generate SQL → Import to D1
```

Useful commands:

```bash
npm run pipeline:normalize
npm run pipeline:generate-sql
npm run pipeline:sync [season]
npm run pipeline:rebuild
```

Participant profile pages contain all races for that participant, even when
the profile was reached from a Tautas or Sporta standings page. During
normalization, each race is filtered using its historical `Grupa` code so that
the same race is not imported into both categories.

The pipeline supports the category code formats used by different seasons:

- `V2-Tau` / `V2-Spo` in 2017/18;
- category-first codes such as `TV-2` / `SV-2` in 2018/19;
- category-second codes such as `VT-30` / `VS-30` from 2019/20 onward.

## Participant identity

Names are used for search, but they are not the unique identity of a
participant. The stable ID from the source result URL, for example
`VA80250698` from `VA80250698.HTM`, is stored as `source_id`. The database
identifies a participant by:

```text
source_id + distance + gender
```

This prevents two different people with the same name from being merged.
Search results include the source identity, and category switching resolves
the same source participant in the selected distance.

## API

Participant search:

```text
GET /api/results?name=<query>&distance=<Tautas|Sporta>
```

Participant history can be requested by database ID:

```text
GET /api/history?id=<id>
```

When switching categories, history is resolved using the source identity:

```text
GET /api/history?source_id=VA80250698&distance=<Tautas|Sporta>
```

The `name` field is not needed for history requests. It is used by the search
endpoint and for displaying the participant name in the UI.

## Project structure

```text
src/                         React frontend
functions/api/[[path]].ts   Cloudflare Pages API
worker/index.ts              Legacy worker API
schema-v2.sql               D1 schema
scripts/pipeline/            Data normalization and import tools
data/                        Race result JSON files
```

## Testing

Run the complete test suite with:

```bash
npm test
```

Pipeline, API, comparison, and chart-related behavior have dedicated tests.
