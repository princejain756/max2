/*
 Web IPC shim used when running in a browser without Electron.
 It exposes a minimal subset of the Electron preload bridge interface
 that our `IpcClient` expects: `invoke` and `on`.

 - invoke(channel, ...args): POSTs to /api/invoke with { channel, args, clientId }
 - on(channel, listener): subscribes via EventSource to /events and dispatches
   messages by channel.

 This file purposefully avoids any framework-specific code so it can be
 tree-shaken in Electron builds.
*/

type Listener = (data: any) => void;

interface WebIpcRenderer {
  invoke: (channel: string, ...args: any[]) => Promise<any>;
  on: (channel: string, listener: Listener) => void;
  removeListener?: (channel: string, listener: Listener) => void;
}

function generateClientId(): string {
  // Simple, readable client id for routing SSE events
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export function createWebIpcRenderer(basePath: string = ""): WebIpcRenderer {
  const clientId = generateClientId();
  const listeners = new Map<string, Set<Listener>>();
  let es: EventSource | null = null;

  function ensureEventSource() {
    if (es) return;
    const url = `${basePath}/events?clientId=${encodeURIComponent(clientId)}`;
    es = new EventSource(url);

    es.onmessage = (event: MessageEvent) => {
      try {
        const parsed = JSON.parse(event.data);
        const channel: string = parsed?.channel;
        const data = parsed?.data;
        if (!channel) return;
        const set = listeners.get(channel);
        if (!set) return;
        for (const fn of set) {
          try {
            fn(data);
          } catch (err) {
            // swallow listener errors to avoid breaking SSE pump
            console.error("[web_ipc] listener error", err);
          }
        }
      } catch (err) {
        console.error("[web_ipc] failed to parse SSE message", err);
      }
    };

    es.onerror = (err) => {
      console.warn("[web_ipc] SSE error", err);
      // Browser will try to reconnect automatically
    };
  }

  async function invoke(channel: string, ...args: any[]): Promise<any> {
    const url = `${basePath}/api/invoke`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ channel, args, clientId }),
      credentials: "same-origin",
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}: ${await res.text()}`);
    }
    const payload = await res.json().catch(() => ({}));
    if (payload && payload.error) {
      throw new Error(payload.error);
    }
    return payload?.data;
  }

  function on(channel: string, listener: Listener) {
    ensureEventSource();
    let set = listeners.get(channel);
    if (!set) {
      set = new Set();
      listeners.set(channel, set);
    }
    set.add(listener);
  }

  function removeListener(channel: string, listener: Listener) {
    const set = listeners.get(channel);
    if (!set) return;
    set.delete(listener);
  }

  return { invoke, on, removeListener };
}


