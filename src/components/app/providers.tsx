"use client";

import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Toaster } from "@/components/ui/sonner";
import { ApiError } from "@/lib/api";
import { useLibrary } from "@/lib/store/library";
import { useSettings } from "@/lib/store/settings";
import { useStudio } from "@/lib/store/studio";
import { report } from "@/lib/telemetry/track";
import { useTmdbKey } from "@/lib/store/tmdb-key";

/** A failed request is worth knowing about when the fault is ours: not a wrong username, and not a lost connection. */
const reportFault = (error: unknown) => {
  if (!(error instanceof ApiError) || error.status >= 500) report(error);
};

export function Providers({ children }: { children: React.ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        queryCache: new QueryCache({ onError: reportFault }),
        mutationCache: new MutationCache({ onError: reportFault }),
        defaultOptions: {
          queries: {
            staleTime: Infinity,
            refetchOnWindowFocus: false,
            // A 4xx will not change on a second try.
            retry: (count, error) => count < 1 && !(error instanceof ApiError && error.status >= 400 && error.status < 500),
          },
        },
      }),
  );

  useEffect(() => {
    // The key first, so that the first films looked up already use it.
    void useTmdbKey.persist.rehydrate();
    void useLibrary.persist.rehydrate();
    void useStudio.persist.rehydrate();
    void useSettings.persist.rehydrate();
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) void navigator.serviceWorker.register("/sw.js");
  }, []);

  const theme = useSettings((state) => state.theme);
  useEffect(() => {
    // The page arrives in English with its theme already set, so wait for the saved choices.
    if (!useSettings.persist.hasHydrated()) return;
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  return (
    <QueryClientProvider client={client}>
      {children}
      <Toaster />
    </QueryClientProvider>
  );
}
