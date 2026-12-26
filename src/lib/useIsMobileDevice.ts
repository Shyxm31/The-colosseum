'use client';

import { useEffect, useState } from 'react';

/** Lightweight pure-React mobile/touch/low-memory detector (no Three.js bundle impact) */
export function useIsMobileDevice(): boolean {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const check = () => {
      const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
      const small = window.innerWidth <= 900;
      const lowMem =
        'deviceMemory' in navigator &&
        typeof (navigator as Navigator & { deviceMemory?: number }).deviceMemory === 'number' &&
        ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8) <= 4;
      setIsMobile(coarse || small || lowMem);
    };
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  return isMobile;
}
