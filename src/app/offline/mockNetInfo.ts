// Simplified mock of netinfo to simulate offline-first environment since we can't reliably install
import { useState, useEffect } from 'react';

// Use a mock store or local context
export const useNetInfo = () => {
  return { isConnected: true, isInternetReachable: true };
};
