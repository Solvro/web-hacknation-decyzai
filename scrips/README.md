# Court Rulings Scraper

This directory contains scripts for scraping court rulings from CBOSA (Centralna Baza Orzeczeń Sądów Administracyjnych).

## Available Scripts

### 1. `fetch-cbosa.ts` - Direct Database Upload
Scrapes court rulings and directly inserts them into the database. Requires database access.

**Usage:**
```bash
pnpm fetch-cbosa
```

**Requirements:**
- Direct database connection
- Database credentials in environment variables
- Worker mode enabled

### 2. `fetch-cbosa-api.ts` - API Upload (Recommended for Local Use)
Scrapes court rulings and uploads them to the server via API endpoint. This allows you to run the scraper locally without needing direct database access.

**Usage:**
```bash
# Default (uploads to localhost:3000)
pnpm fetch-cbosa-api

# Custom API URL
API_BASE_URL=https://your-server.com/api/court-rulings pnpm fetch-cbosa-api
```

**Requirements:**
- Server running with the API endpoint accessible
- No direct database access needed

## Configuration

### Environment Variables

For `fetch-cbosa-api.ts`:
- `API_BASE_URL` - The URL of your API endpoint (default: `http://localhost:3000/api/court-rulings`)

### Script Parameters (editable in the script files)

- `BATCH_SIZE` - Number of rulings to send per API request (default: 10)
- `DELAY_BETWEEN_PAGES` - Delay in milliseconds between scraping pages (default: 5000ms)
- `DELAY_BETWEEN_BATCHES` - Delay in milliseconds between API uploads (default: 1000ms)

## How It Works

1. **Fetches ruling list** - Retrieves links to individual rulings from the search results page
2. **Scrapes ruling details** - Fetches and parses each ruling's HTML to extract:
   - Signature
   - Type
   - Ruling date
   - Status
   - Filing date
   - Court
   - Judges
   - Symbol description
   - Appealed body
   - Result content
   - Verdict
   - Justification
3. **Uploads data** - Either:
   - Directly inserts into database (`fetch-cbosa.ts`)
   - Sends via API to server (`fetch-cbosa-api.ts`)
4. **Queues for embedding** - Each ruling is queued for vector embedding processing

## API Endpoint

The API endpoint is available at `/api/court-rulings` and accepts POST requests with:

```json
{
  "rulings": [
    {
      "signature": "string",
      "type": "string",
      "rulingDate": "string | null",
      "status": "string | null",
      "filingDate": "string | null",
      "court": "string | null",
      "judges": ["string"],
      "symbolDescription": "string | null",
      "appealedBody": "string | null",
      "resultContent": "string | null",
      "verdict": "string | null",
      "justification": "string | null",
      "sourceUrl": "string | null"
    }
  ]
}
```

**Response:**
```json
{
  "success": true,
  "inserted": 10,
  "enqueued": 10,
  "failed": 0,
  "ids": ["uuid1", "uuid2", ...]
}
```

## Running Locally

1. Start your development server:
```bash
pnpm dev
```

2. In another terminal, run the API scraper:
```bash
pnpm fetch-cbosa-api
```

The scraper will upload rulings to your local server at `http://localhost:3000/api/court-rulings`.

## Production Usage

Point the scraper to your production API:

```bash
API_BASE_URL=https://your-production-server.com/api/court-rulings pnpm fetch-cbosa-api
```

## Monitoring

The scripts include comprehensive logging:
- `INFO` - General information about progress
- `SUCCESS` - Successful operations
- `WARN` - Warnings about parsing issues or empty pages
- `ERROR` - Errors during fetching, parsing, or uploading
- `PROGRESS` - Periodic progress updates

All logs include timestamps and relevant data in JSON format for easy monitoring and debugging.
