/*
 Minimal HTTP server that adapts a subset of Electron IPC handlers to HTTP.
 This lets the React app run in a normal browser ("web mode").

 Endpoints:
 - POST /api/invoke { channel, args, clientId }
   Maps common read/write IPC channels to functions below.
 - GET /events?clientId=ID
   SSE stream for pushing event-style updates (chat/app outputs).

 NOTE: This file targets a first useful slice to get the app booting:
   get-user-settings, set-user-settings, get-env-vars,
   list-apps, get-app, get-chat(s), create-app, create-chat,
   chat:stream (SSE events), chat:cancel, get-app-version,
   get-language-model-providers, get-language-models, get-language-models-by-providers.

 We reuse existing business logic imported from IPC handlers/services
 where possible.
*/

import express from "express";
import cors from "cors";
import { initializeDatabase } from "@/db";
import { register as registerRoutes } from "./routes";

const app = express();
app.use(express.json({ limit: "5mb" }));
app.use(cors());

// Initialize DB just like Electron main does
initializeDatabase();

// Mount routes (invoke + events)
registerRoutes(app);

export function startHttpServer(port = Number(process.env.PORT) || 3000) {
  return new Promise<void>((resolve) => {
    app.listen(port, () => {
      console.log(`[web-mode] HTTP server listening on http://127.0.0.1:${port}`);
      resolve();
    });
  });
}

// Allow direct run: node dist-server/http_server.js
if (require.main === module) {
  startHttpServer().catch((err) => {
    console.error("Failed to start HTTP server", err);
    process.exit(1);
  });
}


