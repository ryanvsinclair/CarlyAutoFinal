"use client";

import { ReactNode } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { usePathname } from "next/navigation";
import RouteGuard from "./RouteGuard";
import LoggedOutNav from "./LoggedOutNav";
import BuyerNav from "./BuyerNav";
import DealerNav from "./DealerNav";
import { CarlyFooter } from "@/components/navigation/CarlyFooter";

export default function StateRouter({ children }: { children: ReactNode }) {
  const { isLoggedOut, isBuyer, isDealerApproved, isLoading, user } = useAuth();
  const pathname = usePathname();

  // Detect app-like routes that should not have footer
  const isMessagesRoute = pathname?.includes('/messages');
  const isAppRoute = isMessagesRoute;

  // Show loading gate during authentication resolution
  // Prevents flash when user is being authenticated
  const isAuthRoute = pathname?.startsWith("/auth");
  if (isLoading || (user && isAuthRoute)) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="w-8 h-8 border-2 border-border border-t-foreground rounded-full animate-spin mx-auto"></div>
          <p className="text-sm text-muted-foreground">Signing you in...</p>
        </div>
      </div>
    );
  }

  if (isLoggedOut) {
    return (
      <RouteGuard>
        <div className="min-h-screen bg-background flex flex-col">
          <LoggedOutNav />
          <main className="flex-1">{children}</main>
          {!isAppRoute && <CarlyFooter />}
        </div>
      </RouteGuard>
    );
  }

  if (isBuyer) {
    return (
      <RouteGuard>
        <div className="min-h-screen bg-background flex flex-col">
          <BuyerNav />
          <main className={isAppRoute ? "flex-1" : "pt-16 flex-1"}>{children}</main>
          {!isAppRoute && <CarlyFooter />}
        </div>
      </RouteGuard>
    );
  }

  if (isDealerApproved) {
    return (
      <RouteGuard>
        {children}
      </RouteGuard>
    );
  }

  return null;
}
