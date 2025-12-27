"use client";

import { ReactNode, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useRouter } from 'next/navigation';
import DealerSidebar from '@/components/dealer/DealerSidebar';

export default function DealerLayout({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  // Prefetch key dealer routes for instant navigation
  useEffect(() => {
    router.prefetch('/dealer');
    router.prefetch('/dealer/listings');
    router.prefetch('/dealer/appointments');
    router.prefetch('/dealer/messages');
    router.prefetch('/dealer/insights');
    router.prefetch('/dealer/reputation');
    router.prefetch('/dealer/settings');
  }, [router]);

  useEffect(() => {
    if (!loading && (!user || user.role !== 'dealer')) {
      router.push('/auth/dealer');
    }
  }, [user, loading, router]);

  if (loading || !user || user.role !== 'dealer') {
    return null;
  }

  return (
    <div className="flex h-screen">
      <DealerSidebar />
      <main className="flex-1 overflow-y-auto">
        <div className="animate-in fade-in duration-200">
          {children}
        </div>
      </main>
    </div>
  );
}
