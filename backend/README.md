# SN backend

Standalone API for the SN app. Separate hosting from Dukan — do not deploy on Dukan's VPS.

    POST /v1/corrections   multipart: payload (JSON: prompt, history) + files[] (JPEG/PNG/HEIC/PDF)
                           headers: x-sn-app-key, x-sn-device
                           → { text, title?, isMock }
    GET  /health

## Run
    npm install
    npm test
    npm run dev                       # http://localhost:8080, provider "mock"
    docker build -t sn-backend .      # for the SN host

## Model
`SN_PROVIDER=claude` uses Claude Sonnet 5.5 (`SN_CLAUDE_MODEL`, `SN_CLAUDE_EFFORT`, key in `ANTHROPIC_API_KEY`).
Pages are sent as images (HEIC converted, long edge capped at 2000 px) and PDFs as documents.
If the model declines for a safety reason, the API's server-side fallback retries on another model.

## Adding another model
1. `src/providers/<name>.ts` implementing `CorrectionProvider`, reading its key from `process.env`.
2. Register it in `src/providers/index.ts`.
3. Set `SN_PROVIDER=<name>` and the key in the server environment. The app does not change.

Provider keys exist only in this server's environment. Logs record metadata only (no prompts, no images).
