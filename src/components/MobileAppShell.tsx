'use client';

import type { ReactNode } from 'react';

interface MobileAppShellProps {
  children: ReactNode;
  embedded?: boolean;
  darkSurface?: boolean;
  surfaceClassName?: string;
}

export function MobileAppShell({
  children,
  embedded = false,
  darkSurface = false,
  surfaceClassName,
}: MobileAppShellProps) {
  const bgClass = darkSurface ? 'bg-on-surface' : surfaceClassName || 'bg-surface';

  if (embedded) {
    return (
      <div
        className={`app-shell-lock relative w-full h-full overflow-hidden select-none flex flex-col transition-colors duration-700 ease-out ${bgClass}`}
      >
        {children}
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] w-full md:bg-surface-soft md:flex md:items-center md:justify-center md:p-4 overflow-hidden">
      <div
        className={`app-shell-lock relative w-full h-[100dvh] md:max-w-[430px] md:h-[min(880px,96dvh)] mx-auto overflow-hidden select-none flex flex-col md:rounded-[36px] md:shadow-2xl transition-colors duration-700 ease-out ${bgClass}`}
      >
        {children}
      </div>
    </div>
  );
}

