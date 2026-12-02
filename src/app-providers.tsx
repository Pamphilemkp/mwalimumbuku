"use client";

import { useEffect, useState, type ComponentType, type ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/src/components/ui/toaster";
import { Toaster as Sonner } from "@/src/components/ui/sonner";
import { TooltipProvider } from "@/src/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/src/hooks/useAuth";
import { LanguageProvider } from "@/src/i18n/LanguageContext";
import { AppSplash } from "@/src/components/ui/loading";

// The support panel is only needed after sign-in. It is imported at runtime then, so signed-out
// visitors (landing, sign-in, sign-up) neither download nor preload it.
function SupportWidgetGate() {
  const { user } = useAuth();
  const [Widget, setWidget] = useState<ComponentType | null>(null);
  const signedIn = Boolean(user);
  useEffect(() => {
    if (!signedIn || Widget) return;
    let cancelled = false;
    void import("@/src/components/support/SupportWidget").then((module) => {
      if (!cancelled) setWidget(() => module.default);
    });
    return () => {
      cancelled = true;
    };
  }, [signedIn, Widget]);
  return signedIn && Widget ? <Widget /> : null;
}

export default function AppProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 1000 * 60 * 2,
            gcTime: 1000 * 60 * 5,
            refetchOnWindowFocus: false,
            retry: 2,
          },
        },
      }),
  );

  useEffect(() => {
    (window as Window & { __queryClient?: QueryClient }).__queryClient = queryClient;
  }, [queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <LanguageProvider>
          <TooltipProvider>
            <Toaster />
            <Sonner />
            <SupportWidgetGate />
            <AppSplash />
            {children}
          </TooltipProvider>
        </LanguageProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
