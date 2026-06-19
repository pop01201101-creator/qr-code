# QR Attendance System

A fully offline-capable, single-page web app for event attendance tracking via QR codes.

## Features

- **Scan Screen**: Live camera QR scanning with `html5-qrcode`, manual ID entry fallback, event name selector, real-time success/error toasts, duplicate detection
- **Attendance List**: Per-event attendance log, searchable + sortable table, CSV export, clear event data
- **Roster / QR Generator**: Upload Excel/CSV roster via SheetJS, column mapping UI, bulk QR code generation, ZIP download via JSZip

## Run Locally

```bash
# Install dependencies
npm install

# Start dev server
npm run dev

# Build for production
npm run build
```

Open http://localhost:5173

## Tech Stack

- **React 18** + **Vite** (frontend framework + bundler)
- **html5-qrcode** — camera-based QR scanning
- **qrcode** — QR code generation (canvas/SVG)
- **SheetJS (xlsx)** — Excel/CSV parsing
- **JSZip** — bulk ZIP downloads
- **Tailwind CSS** — utility styling

## Local Persistence

All data is stored in `localStorage` under these keys:
- `qra_events` — list of event names
- `qra_attendance_{eventName}` — attendance records per event
- `qra_roster_{eventName}` — uploaded roster per event

## Optional REST API Hooks

The app includes `src/api.js` with commented-out REST hooks. Set `VITE_API_BASE_URL` in `.env` to enable:

```env
VITE_API_BASE_URL=https://your-server.com/api
```

### Example Endpoints

| Method | Path | Body | Description |
|--------|------|------|-------------|
| `POST` | `/events` | `{ name }` | Create event |
| `GET` | `/events` | — | List events |
| `POST` | `/events/:id/attendance` | `{ id, name, timestamp }` | Log attendance |
| `GET` | `/events/:id/attendance` | — | Get attendance list |
| `POST` | `/events/:id/roster` | `{ roster: [...] }` | Upload roster |
| `GET` | `/events/:id/roster` | — | Get roster |

## Deployment

### Netlify / Vercel

```bash
npm run build
# Deploy the `dist/` folder
```

### Docker

```dockerfile
FROM node:20-alpine AS build
WORKDIR /app
COPY . .
RUN npm ci && npm run build

FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
```

## Project Structure

```
src/
├── App.jsx              # Root component + navigation
├── main.jsx             # Entry point
├── api.js               # Optional REST API hooks
├── store.js             # localStorage persistence layer
├── components/
│   ├── Toast.jsx        # Toast notification system
│   ├── Modal.jsx        # Generic modal wrapper
│   └── NavBar.jsx       # Bottom navigation bar
├── screens/
│   ├── ScanScreen.jsx   # Camera QR scanning + manual entry
│   ├── AttendanceScreen.jsx  # Searchable/sortable attendance list
│   └── RosterScreen.jsx # Roster upload + bulk QR generation
└── utils/
    ├── qr.js            # QR generation helpers
    ├── csv.js           # CSV export helpers
    └── zip.js           # JSZip bulk download helpers
```
