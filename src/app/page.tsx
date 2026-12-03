'use client';

import { useAuthStore } from '@/stores/authStore';
import { Box, CircularProgress } from '@mui/material';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

export default function HomePage() {
  const router = useRouter();
  const { isAuthenticated, hasHydrated } = useAuthStore();

  useEffect(() => {
    if (!hasHydrated) return;
    router.replace(isAuthenticated ? '/dashboard' : '/login');
  }, [hasHydrated, isAuthenticated, router]);

  return (
    <Box sx={{ height: '100dvh', display: 'grid', placeItems: 'center', bgcolor: 'background.default' }}>
      <CircularProgress />
    </Box>
  );
}