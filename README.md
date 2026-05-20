# CollabCode

> A minimal, real-time collaborative code editor built with **Vite + React**, **Monaco Editor**, and **Socket.IO** — with built-in research instrumentation for measuring propagation delays.

![CollabCode Editor](https://img.shields.io/badge/Monaco_Editor-0078d7?style=flat&logo=visualstudiocode&logoColor=white)
![Socket.IO](https://img.shields.io/badge/Socket.IO-4.x-010101?style=flat&logo=socket.io)
![Vite](https://img.shields.io/badge/Vite-7.x-646cff?style=flat&logo=vite)
![React](https://img.shields.io/badge/React-19.x-61dafb?style=flat&logo=react)

---

## Features

- **Real-time code sync** — edits broadcast instantly to all peers via Socket.IO
- **Remote cursor tracking** — see where other users are typing, with colored labels
- **Room-based sessions** — room ID is derived from the URL hash; share the URL to invite others
- **Peer presence** — status bar shows all connected peers with colored avatars
- **Research instrumentation** — built-in `useMetrics` hook records propagation delays, document sizes, peer count, and more, exportable as CSV or a beautifully styled Excel spreadsheet (featuring sticky headers, auto-adjusted columns, and custom styling matching the brand colors)

---

## Project Structure

```
SocketIO Collaborator/
├── package.json                  ← root: concurrently scripts
│
├── client/                       ← Vite + React frontend (port 5173)
│   ├── vite.config.js            ← proxies /socket.io → localhost:3001
│   └── src/
│       ├── socket.js             ← singleton io() connection
│       ├── App.jsx               ← root layout
│       ├── index.css             ← dark theme (Inter + JetBrains Mono)
│       ├── hooks/
│       │   ├── useCollaboration.js   ← Socket.IO join/sync/cursor logic
│       │   └── useMetrics.js         ← research instrumentation hook
│       └── components/
│           ├── Editor.jsx        ← Monaco editor + remote cursor decorations
│           └── StatusBar.jsx     ← connection state, room ID, peers, CSV export
│
└── server/
    ├── package.json
    └── server.js                 ← Socket.IO server, in-memory room state (port 3001)
```

---

## Getting Started

### Prerequisites

- **Node.js** ≥ 18
- **npm** ≥ 9

### Install dependencies

```bash
# From the project root — installs server + client deps in one shot
npm run install:all
```

Or install separately:

```bash
cd server && npm install
cd ../client && npm install
```

### Run

#### Windows One-Click Launcher (`run.bat`)

For Windows users, a robust launcher script `run.bat` is available in the root directory. You can run it by simply double-clicking the file in Windows File Explorer or running:
```cmd
.\run.bat
```
This launcher automates:
1. **Environment Validation**: Checks for a valid Node.js installation.
2. **Dependency Management**: Detects if `node_modules` are missing in the root, `client`, or `server` directories and installs them automatically using `npm install` and `npm run install:all`.
3. **Concurrent Servers**: Boots both the Socket.IO server (on port 3001) and the Vite client dev server (on port 5173) concurrently in a single terminal window.

---

#### Manual Execution

```bash
# Start both server and client with a single command (from project root)
npm run dev
```

Or in separate terminals:

```bash
# Terminal 1 — Socket.IO server on :3001
cd server && node server.js

# Terminal 2 — Vite dev server on :5173
cd client && npm run dev
```

> **Note:** If port 3001 is already in use (e.g. from a previous run), kill the existing process before running `npm run dev` or `run.bat`.

### Open the editor

```
http://localhost:5173
```

A room ID is auto-generated from the URL hash (e.g. `#A3F7KQ`). **Share that full URL** with other users to collaborate in the same room.

---

## Socket.IO Event Protocol

| Event | Direction | Payload |
|---|---|---|
| `join-room` | client → server | `{ roomId, userId, username }` |
| `room-state` | server → joiner | `{ code, users }` |
| `code-change` | client → server | `{ roomId, code, eventId, originTimestamp }` |
| `code-update` | server → peers | `{ code, userId, eventId, originTimestamp }` |
| `cursor-change` | client → server | `{ roomId, position }` |
| `cursor-update` | server → peers | `{ userId, username, color, position }` |
| `user-joined` | server → room | `{ userId, username, color, users }` |
| `user-left` | server → room | `{ userId, users }` |

> `eventId` and `originTimestamp` are injected by `useMetrics` for propagation delay measurement and forwarded transparently by the server.

---

## Research Instrumentation — `useMetrics`

`useMetrics` is a self-contained ES module hook that instruments the Socket.IO client to collect per-edit metrics for comparative sync-protocol research.

### Usage

```js
import { useMetrics } from './hooks/useMetrics';
import socket from './socket';

const { logs, logCount, downloadCSV, downloadExcel } = useMetrics(socket, {
  userId,
  username,
  users,       // array — dynamic list of active users for live username lookup
  peerCount,   // number — update when peer list changes
});
```

### How it works

1. **Intercepts `socket.emit`** — tags every outgoing `code-change` with a unique `eventId` and `originTimestamp` before sending. All other events are unaffected. The original `emit` is fully restored on unmount.
2. **Listens for `code-update`** — computes `propagationDelayMs = Date.now() − originTimestamp` for each received edit.
3. **Dynamic Username Resolution** — translates raw user IDs in network events into active usernames in real-time (using the updated peer list `users` and a `useRef`/`useEffect` lookup mechanism). This ensures that username changes (renames) made by any client are immediately and accurately reflected in the exported telemetry logs.
4. **De-duplicates** via a `Set`:
   - Local entries keyed by `eventId`
   - Remote entries keyed by `recv_<eventId>_<userId>` (unique per-receiver)

### Data Export (CSV & Excel)

Click the **`↓ Export`** button in the status bar to open the export menu. You can choose from:

1. **CSV Export**: Click the CSV option (or call `downloadCSV()` programmatically) to export a raw comma-separated file named `collab-metrics-<ISO-timestamp>.csv`.
2. **Excel Export**: Click the Excel option (or call `downloadExcel()`) to compile an XML Spreadsheet 2003 (`.xls`) file featuring:
   - **Sticky Top Row**: Header row is frozen (`<FreezePanes/>`) for easy scrolling.
   - **Modern Brand Styling**: Custom `#7C6AF7` purple bold header blocks.
   - **Auto-fit Columns**: Pre-configured column widths prevent content truncation, and native Excel cell types (e.g. `Number`) ensure correct data typing.

**Exact column order for both formats:**

```
eventId, sender, receiver, source, originTimestamp, receiveTimestamp,
propagationDelayMs, updateSizeBytes, docSizeBytes, stateVectorSize,
structCount, peerCount, memoryUsageBytes
```

| Column | Notes |
|---|---|
| `source` | `"Local"` or `"Remote"` |
| `propagationDelayMs` | `0` for local edits; network RTT for remote |
| `updateSizeBytes` | UTF-8 byte size of the code payload |
| `docSizeBytes` | Full document size (same as update — full-doc sync protocol) |
| `stateVectorSize` | Always `null` (N/A for Socket.IO) |
| `structCount` | Always `null` (N/A for Socket.IO) |
| `memoryUsageBytes` | `performance.memory.usedJSHeapSize` — Chrome only; `null` elsewhere |

> Each log entry also carries `contentChecksum` (djb2 hash, for consistency checking) — this is accessible via the `logs` array but excluded from the export files to keep headers consistent with CRDT-based schemas.

---

## Limitations

- **No persistence** — room state is held in server memory. Restarting the server clears all documents.
- **Full-document sync** — the entire document is broadcast on every edit (no operational transforms or CRDTs). This is intentional for simplicity and makes Socket.IO directly comparable to CRDT-based protocols in research.
- **Single language** — the Monaco editor is configured for JavaScript. Change `defaultLanguage` in `Editor.jsx` to switch.
- **`memoryUsageBytes`** — only available in Chromium-based browsers.

---

