'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { BukuKenanganView } from '@/components/BukuKenanganView';
import { MobileAppShell } from '@/components/MobileAppShell';

export default function KenanganPage() {
  const router = useRouter();
  const [memories, setMemories] = useState([]);

  const refreshMemories = useCallback(async () => {
    try {
      const res = await fetch('/api/memories', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.memories)) {
        setMemories(data.memories);
      }
    } catch {
      // ignore offline error
    }
  }, []);

  useEffect(() => {
    refreshMemories();
  }, [refreshMemories]);

  return (
    <MobileAppShell surfaceClassName="bg-surface">
      <BukuKenanganView
        memories={memories}
        onBack={() => router.push('/ibu')}
        onRefresh={refreshMemories}
      />
    </MobileAppShell>
  );
}

