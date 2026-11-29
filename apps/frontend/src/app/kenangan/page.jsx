'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { BukuKenanganView } from '@/components/BukuKenanganView';
import { MobileAppShell } from '@/components/MobileAppShell';
import { memoriesHeaders } from '@/lib/familyKey';
import { getSocket } from '@/lib/socket';

export default function KenanganPage() {
  const router = useRouter();
  const [memories, setMemories] = useState([]);

  const refreshMemories = useCallback(async () => {
    try {
      const res = await fetch('/api/memories', { cache: 'no-store', headers: memoriesHeaders() });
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
    const socket = getSocket();
    const handleMemoriesSync = (event) => {
      if (!event || !event.type) return;
      if (event.type === 'upsert' && event.story) {
        setMemories((prev) => [event.story, ...prev.filter((m) => m.id !== event.story.id)]);
      } else if (event.type === 'delete' && event.id) {
        setMemories((prev) => prev.filter((m) => m.id !== event.id));
      } else if (event.type === 'clear') {
        setMemories([]);
      }
    };
    socket.on('memories:sync', handleMemoriesSync);
    return () => {
      socket.off('memories:sync', handleMemoriesSync);
    };
  }, [refreshMemories]);

  return (
    <MobileAppShell surfaceClassName="bg-surface">
      <BukuKenanganView
        memories={memories}
        onBack={() => router.push('/ibu')}
        onRefresh={refreshMemories}
        onDeleteMemory={(id) => {
          getSocket().emit('memory:delete', { id });
          setMemories((prev) => prev.filter((m) => m.id !== id));
        }}
        onClearAll={() => {
          getSocket().emit('memory:clear', {});
          setMemories([]);
        }}
      />
    </MobileAppShell>
  );
}
