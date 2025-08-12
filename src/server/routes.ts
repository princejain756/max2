import type { Express, Request, Response } from "express";
import { EventEmitter } from "events";
import {
  readSettings,
  writeSettings,
} from "@/main/settings";
import { getLanguageModelProviders, getLanguageModels, getLanguageModelsByProviders } from "@/ipc/shared/language_model_helpers";
import { db } from "@/db";
import { apps as appsTable, chats as chatsTable } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { getDyadAppPath } from "@/paths/paths";
import fs from "node:fs";
import path from "node:path";
import { registerChatStreamHttpBridge } from "./stream_bridge";

// Simple in-memory SSE bus: clientId -> Response
const clients = new Map<string, Response>();
export const sse = new EventEmitter();

function sendEvent(clientId: string, channel: string, data: any) {
  const res = clients.get(clientId);
  if (!res) return;
  res.write(`data: ${JSON.stringify({ channel, data })}\n\n`);
}

export function register(app: Express) {
  // SSE endpoint
  app.get("/events", (req: Request, res: Response) => {
    const clientId = String(req.query.clientId || "");
    if (!clientId) return res.status(400).end("clientId required");
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders?.();
    clients.set(clientId, res);
    req.on("close", () => {
      clients.delete(clientId);
    });
  });

  // Bridge chat stream events to SSE
  registerChatStreamHttpBridge({ onEvent: sendEvent });

  // Generic invoke endpoint
  app.post("/api/invoke", async (req: Request, res: Response) => {
    try {
      const { channel, args = [], clientId } = req.body || {};
      if (!channel) return res.status(400).json({ error: "channel required" });

      // Map selected IPC channels to HTTP handlers
      switch (channel) {
        case "get-user-settings": {
          const data = readSettings();
          return res.json({ data });
        }
        case "set-user-settings": {
          const [settings] = args as [any];
          writeSettings(settings);
          const data = readSettings();
          return res.json({ data });
        }
        case "get-language-model-providers": {
          const data = await getLanguageModelProviders();
          return res.json({ data });
        }
        case "get-language-models": {
          const [params] = args as [{ providerId: string }];
          const data = await getLanguageModels(params);
          return res.json({ data });
        }
        case "get-language-models-by-providers": {
          const data = await getLanguageModelsByProviders();
          return res.json({ data });
        }
        case "list-apps": {
          // For web mode MVP: show all apps (single-tenant server)
          const apps = await db.query.apps.findMany({ orderBy: [desc(appsTable.createdAt)] });
          return res.json({ data: { apps, appBasePath: getDyadAppPath("$APP_BASE_PATH") } });
        }
        case "get-app": {
          const [appId] = args as [number];
          const appRow = await db.query.apps.findFirst({ where: eq(appsTable.id, appId) });
          if (!appRow) throw new Error("App not found");
          // Add minimal extra fields used in UI
          let files: string[] = [];
          const base = getDyadAppPath(appRow.path);
          if (fs.existsSync(base)) {
            files = fs.readdirSync(base);
          }
          return res.json({ data: { ...appRow, files } });
        }
        case "create-app": {
          const [{ name }] = args as [{ name: string }];
          const [app] = await db.insert(appsTable).values({ name, path: name }).returning();
          const [chat] = await db.insert(chatsTable).values({ appId: app.id }).returning();
          return res.json({ data: { app, chatId: chat.id } });
        }
        case "create-chat": {
          const [appId] = args as [number];
          const [chat] = await db.insert(chatsTable).values({ appId }).returning();
          return res.json({ data: chat.id });
        }
        case "get-chat": {
          const [chatId] = args as [number];
          const chat = await db.query.chats.findFirst({ where: eq(chatsTable.id, chatId), with: { messages: true } });
          if (!chat) throw new Error("Chat not found");
          return res.json({ data: chat });
        }
        case "get-chats": {
          const [appId] = args as [number | undefined];
          const chats = await db.query.chats.findMany({
            where: appId ? eq(chatsTable.appId, appId) : undefined,
            orderBy: [desc(chatsTable.createdAt)],
          });
          return res.json({ data: chats });
        }
        case "get-app-version": {
          const pkg = require("../../package.json");
          return res.json({ data: { version: pkg.version } });
        }

        // Streaming entrypoint; stream bridge forwards chunks to clientId via SSE
        case "chat:stream": {
          const [params] = args as [any];
          const data = await (global as any).__web_chat_stream(params, String(clientId));
          return res.json({ data });
        }
        case "chat:cancel": {
          const [chatId] = args as [number];
          const cancel = (global as any).__web_chat_cancel as (id: number) => void;
          if (cancel) cancel(chatId);
          return res.json({ data: true });
        }

        default:
          return res.status(404).json({ error: `Unhandled channel: ${channel}` });
      }
    } catch (err: any) {
      return res.status(500).json({ error: String(err?.message || err) });
    }
  });
}


