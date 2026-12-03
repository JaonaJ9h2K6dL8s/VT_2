'use client';

import AppShell from '@/components/AppShell';
import type { EventSeverity } from '@/types';
import {
  CheckCircle as CheckCircleIcon, Error as ErrorIcon, Info as InfoIcon,
  Refresh as RefreshIcon, Warning as WarningIcon,
} from '@mui/icons-material';
import {
  Box, Card, CardContent, Chip, CircularProgress, IconButton, MenuItem,
  Stack, TextField, Typography,
} from '@mui/material';
import { useCallback, useEffect, useState } from 'react';

interface SecurityEvent {
  id: string; userId: string; username: string; type: string;
  severity: EventSeverity; message: string; ipAddress: string; createdAt: string;
}

const severityMeta: Record<EventSeverity, { label: string; color: string; bg: string; icon: typeof InfoIcon }> = {
  info: { label: 'Info', color: '#1C6F9E', bg: '#E4F3FA', icon: InfoIcon },
  success: { label: 'Succès', color: '#18764B', bg: '#E1F5E9', icon: CheckCircleIcon },
  warning: { label: 'Alerte', color: '#A95A08', bg: '#FFF0D9', icon: WarningIcon },
  critical: { label: 'Critique', color: '#C23E35', bg: '#FDEBE8', icon: ErrorIcon },
};

function formatDate(value: string) {
  try {
    return new Date(value + (value.endsWith('Z') ? '' : 'Z')).toLocaleString('fr-FR', {
      day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit',
    });
  } catch {
    return value;
  }
}

export default function EvenementsPage() {
  const [events, setEvents] = useState<SecurityEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [severity, setSeverity] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/evenements${severity ? `?severity=${severity}` : ''}`);
      if (res.ok) setEvents((await res.json()).events);
    } finally {
      setLoading(false);
    }
  }, [severity]);

  useEffect(() => { load(); }, [load]);

  return (
    <AppShell>
      <Stack spacing={3} className="animate-in">
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap' }}>
          <Box>
            <Typography variant="h5" fontWeight={800}>Journal de sécurité</Typography>
            <Typography variant="body2" color="text.secondary">{events.length} événement(s)</Typography>
          </Box>
          <Stack direction="row" spacing={1}>
            <TextField select size="small" value={severity} onChange={(e) => setSeverity(e.target.value)} sx={{ minWidth: 150 }}>
              <MenuItem value="">Toutes les gravités</MenuItem>
              <MenuItem value="info">Info</MenuItem>
              <MenuItem value="success">Succès</MenuItem>
              <MenuItem value="warning">Alerte</MenuItem>
              <MenuItem value="critical">Critique</MenuItem>
            </TextField>
            <IconButton onClick={load} disabled={loading} title="Actualiser"><RefreshIcon /></IconButton>
          </Stack>
        </Box>

        <Card>
          <CardContent>
            {loading ? (
              <Box sx={{ display: 'grid', placeItems: 'center', py: 6 }}><CircularProgress /></Box>
            ) : events.length === 0 ? (
              <Typography variant="body2" color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>Aucun événement.</Typography>
            ) : (
              <Stack spacing={1.5}>
                {events.map((ev) => {
                  const meta = severityMeta[ev.severity] || severityMeta.info;
                  const Icon = meta.icon;
                  return (
                    <Box key={ev.id} sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, p: 1.5, borderRadius: 3, bgcolor: 'var(--workspace-soft)' }}>
                      <Box sx={{ width: 32, height: 32, borderRadius: 2, display: 'grid', placeItems: 'center', bgcolor: meta.bg, color: meta.color, flexShrink: 0 }}>
                        <Icon sx={{ fontSize: 19 }} />
                      </Box>
                      <Box sx={{ minWidth: 0, flex: 1 }}>
                        <Typography sx={{ fontSize: '.82rem', fontWeight: 600 }}>{ev.message}</Typography>
                        <Typography sx={{ fontSize: '.7rem', color: 'text.secondary' }}>
                          {ev.username} · {ev.type} · IP {ev.ipAddress || '—'}
                        </Typography>
                      </Box>
                      <Box sx={{ textAlign: 'right', flexShrink: 0 }}>
                        <Chip size="small" label={meta.label} sx={{ bgcolor: meta.bg, color: meta.color, fontWeight: 700, fontSize: '.62rem' }} />
                        <Typography sx={{ fontSize: '.66rem', color: 'text.secondary', mt: 0.5 }}>{formatDate(ev.createdAt)}</Typography>
                      </Box>
                    </Box>
                  );
                })}
              </Stack>
            )}
          </CardContent>
        </Card>
      </Stack>
    </AppShell>
  );
}