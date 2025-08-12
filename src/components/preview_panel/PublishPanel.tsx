import { useEffect, useMemo, useState } from "react";
import { useAtomValue } from "jotai";
import { selectedAppIdAtom } from "@/atoms/appAtoms";
import { useLoadApp } from "@/hooks/useLoadApp";
import { IpcClient } from "@/ipc/ipc_client";
import { Button } from "@/components/ui/button";

export const PublishPanel = () => {
  const selectedAppId = useAtomValue(selectedAppIdAtom);
  const { app, loading } = useLoadApp(selectedAppId);
  const [localUser, setLocalUser] = useState<{ name?: string; phoneNumber?: string; id?: number } | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await IpcClient.getInstance().localAuthGetCurrentUser();
        setLocalUser(res?.user ?? null);
      } catch {
        setLocalUser(null);
      }
    })();
  }, []);

  const sanitizeNameForSubdomain = (raw: string | undefined): string => {
    const cleaned = (raw || "").toLowerCase().replace(/[^a-z0-9]+/g, "");
    return cleaned.slice(0, 24) || "user";
  };

  const shortHash = (input: string): string => {
    let hash = 5381;
    for (let i = 0; i < input.length; i++) {
      hash = ((hash << 5) + hash) + input.charCodeAt(i);
      hash |= 0;
    }
    const positive = hash >>> 0;
    return positive.toString(36).slice(0, 4);
  };

  const predictedUrl = useMemo(() => {
    const base = sanitizeNameForSubdomain(localUser?.name);
    const seed = String(localUser?.id ?? localUser?.phoneNumber ?? "");
    const sub = `${base}${shortHash(seed)}`;
    return `https://${sub}.maninfini.com`;
  }, [localUser]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-8 text-center">
        <div className="w-12 h-12 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
          <svg
            className="w-6 h-6 text-blue-600 dark:text-blue-400 animate-spin"
            fill="none"
            viewBox="0 0 24 24"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="m4 12a8 8 0 0 1 8-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 0 1 4 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            />
          </svg>
        </div>
        <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100">
          Loading...
        </h2>
      </div>
    );
  }

  if (!selectedAppId || !app) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-8 text-center">
        <div className="w-12 h-12 rounded-full bg-gray-100 dark:bg-gray-900/30 flex items-center justify-center">
          <svg
            className="w-6 h-6 text-gray-600 dark:text-gray-400"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"
            />
          </svg>
        </div>
        <h2 className="text-xl font-semibold text-gray-900 dark:text-gray-100">
          No App Selected
        </h2>
        <p className="text-gray-600 dark:text-gray-400 max-w-md">
          Select an app to view publishing options.
        </p>
      </div>
    );
  }

  return (
    <div className="flex h-full items-center justify-center p-6">
      <div className="text-center space-y-4">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-gray-100">Your Website Link</h1>
        {app.vercelDeploymentUrl ? (
          <div className="space-y-3">
            <p className="text-gray-600 dark:text-gray-300">Your site is live at:</p>
            <Button
              onClick={() => IpcClient.getInstance().openExternalUrl(app.vercelDeploymentUrl!)}
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              Open {new URL(app.vercelDeploymentUrl).hostname}
            </Button>
            <p className="text-sm text-gray-600 dark:text-gray-400 font-mono">{app.vercelDeploymentUrl}</p>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-gray-600 dark:text-gray-300">Your reserved link:</p>
            <div className="font-mono text-sm text-blue-600 dark:text-blue-400">{predictedUrl}</div>
            <p className="text-xs text-gray-500">This will be your public URL once publishing completes.</p>
          </div>
        )}
      </div>
    </div>
  );
};
