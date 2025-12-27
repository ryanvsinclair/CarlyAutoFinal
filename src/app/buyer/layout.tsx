"use client";

import { ReactNode, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import BuyerNav from "@/components/layouts/BuyerNav";

export default function BuyerLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { user, isBuyer, isLoading } = useAuth();

  useEffect(() => {
    if (!isLoading && (!user || !isBuyer)) {
      router.replace("/explore");
    }
  }, [user, isBuyer, isLoading, router]);

  // Don't render children until auth is verified
  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="w-8 h-8 border-2 border-neutral-300 border-t-neutral-900 dark:border-neutral-700 dark:border-t-neutral-100 rounded-full animate-spin mx-auto" />
          <p className="text-sm text-neutral-500">Loading...</p>
        </div>
      </div>
    );
  }

  if (!user || !isBuyer) {
    return null;
  }

  return (
    <>
      <BuyerNav />
      <main>{children}</main>
    </>
  );
}
