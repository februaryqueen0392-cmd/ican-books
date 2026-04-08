# Academy Book Orders — Autotally v3.0

A daily book order tracking and tally system for academies/schools. Manage student book requests, track order statuses, and export daily summaries as images.

## Features

- **Add Book Entries** — Quick entry with autocomplete suggestions sourced from PDF filenames in the parent `BOOKS/` directory
- **Date-Based Filtering** — View and manage orders for any specific date
- **Status Toggle** — Mark entries as "Done" (ordered) or "Pending" with a single click
- **Daily Summary** — Auto-tallied breakdown of books by title (ordered vs pending counts)
- **Export as Image** — Download the daily summary as a JPEG for sharing
- **Responsive** — Dark glassmorphism UI, works on desktop and mobile

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 19.2, Vite 7.3, html-to-image 1.11 |
| Backend | Node.js, Express 5.2 |
| Storage | Flat-file JSON (`orders.json`) |
| Styling | Plain CSS (dark glassmorphism theme) |

## Prerequisites

- [Node.js](https://nodejs.org/) v18 or later
- npm (comes with Node.js)

## Getting Started

### 1. Install Dependencies

```bash
# Install root-level dependencies
npm install

# Install backend dependencies
cd backend && npm install && cd ..

# Install frontend dependencies
cd frontend && npm install && cd ..
```

### 2. Start the Application

```bash
# Start both backend and frontend concurrently
npm run dev
```

This will:
- Start the **backend API** on `http://localhost:3001`
- Start the **frontend dev server** on `http://localhost:5173`

Or start them individually:

```bash
# Backend only
npm run dev:backend

# Frontend only
npm run dev:frontend
```

### 3. Open in Browser

Navigate to `http://localhost:5173`

## Project Structure

```
book-tally-app/
├── backend/
│   ├── index.js              # Express API server
│   ├── orders.json           # Persistent order data (auto-created)
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── App.jsx           # Main React component (all UI logic)
│   │   ├── index.css         # Application styles (glassmorphism theme)
│   │   └── main.jsx          # React entry point
│   ├── vite.config.js
│   └── package.json
├── package.json              # Root-level scripts & dependencies
└── README.md
```

## API Endpoints

All endpoints run on `http://localhost:3001`

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/suggestions` | Get book name suggestions (from PDF filenames) |
| `GET` | `/api/orders?date=YYYY-MM-DD` | Get orders (optionally filtered by date) |
| `POST` | `/api/orders` | Create a new order entry |
| `PATCH` | `/api/orders/:id/toggle` | Toggle order status (ordered ↔ pending) |
| `DELETE` | `/api/orders/:id` | Delete an order |

### Request/Response Examples

**Create Order**
```json
POST /api/orders
{
  "bookName": "Reading Explorer 3",
  "tag": "Mok Min Chan",
  "orderDate": "2026-04-07",
  "currentBook": "Subject Link 4"
}
```

**Get Orders**
```json
GET /api/orders?date=2026-04-07
{
  "orders": [...],
  "tally": [
    { "name": "Reading Explorer 3", "quantity": 3, "orderedQuantity": 2 }
  ]
}
```

## How Autocomplete Works

The `/api/suggestions` endpoint scans the `BOOKS/` directory (`../../` relative to the backend) for `.pdf` files and returns their names (without the `.pdf` extension). This provides contextual autocomplete based on the actual books available.

New PDFs added to the `BOOKS/` directory are automatically detected (via chokidar file watcher).

## Configuration

### Backend Port

Edit `backend/index.js` and change the `PORT` constant (default: `3001`).

### Books Directory

The books directory is resolved relative to the backend:
```js
const BOOKS_DIR = path.join(__dirname, '../../');
```
Modify this path if your PDF files are located elsewhere.

### Authentication (Optional)

The API supports optional API key authentication. By default, authentication is **disabled** (development mode).

To enable it, set the `API_KEY` environment variable:

```bash
# Linux/macOS
export API_KEY=your-secret-key-here
npm run dev

# Windows (CMD)
set API_KEY=your-secret-key-here
npm run dev
```

Once enabled, all API requests must include the key:
```
Authorization: Bearer your-secret-key-here
```

## Development

```bash
# Run linter
cd frontend && npm run lint

# Build frontend for production
cd frontend && npm run build
```

## Version History

- **v3.0** — Current version with image export, glassmorphism UI, and daily summaries
- Prior versions handled basic tally functionality

## License

ISC
# ican-books
# ican-books
# ican-books
