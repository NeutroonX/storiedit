"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Toaster } from "@/components/ui/sonner";
import { ApiError } from "@/lib/api";
import { useLibrary } from "@/lib/store/library";
import { useSettings } from "@/lib/store/settings";
import { useStudio } from "@/lib/store/studio";

export function Providers({ children }: { children: React.ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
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
    void useLibrary.persist.rehydrate();
    void useStudio.persist.rehydrate();
    void useSettings.persist.rehydrate();
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) void navigator.serviceWorker.register("/sw.js");
  }, []);

  const { locale, theme } = useSettings();
  useEffect(() => {
    // The page arrives in English with its theme already set, so wait for the saved choices.
    if (!useSettings.persist.hasHydrated()) return;
    document.documentElement.lang = locale;
    document.documentElement.dataset.theme = theme;
  }, [locale, theme]);

  return (
    <QueryClientProvider client={client}>
      {children}
      <Toaster />
    </QueryClientProvider>
  );
}
