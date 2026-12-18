'use client';

import { useEffect, useState } from 'react';
import { DEFAULT_MIN_DONATION_RUPEES, minimumDonationRupees } from './donation-limits.mjs';

export function useDonationMinimum(initial = DEFAULT_MIN_DONATION_RUPEES) {
  const [minimum, setMinimum] = useState(() => minimumDonationRupees(initial));
  useEffect(() => {
    const controller = new AbortController();
    async function refresh() {
      try {
        const response = await fetch('/api/donations/orders', {
          cache: 'no-store',
          signal: controller.signal,
        });
        if (response.ok) {
          const result = await response.json();
          setMinimum(minimumDonationRupees(result.minimumDonationRupees));
        }
      } catch {
        // Keep the last known value. Order creation validates the current setting.
      }
    }
    void refresh();
    window.addEventListener('focus', refresh);
    return () => {
      controller.abort();
      window.removeEventListener('focus', refresh);
    };
  }, []);
  return minimum;
}
