'use client';

import AppShell from '@/components/AppShell';
import type { EventSeverity } from '@/types';
import {
  People as PeopleIcon, Shield as ShieldIcon, Warning as WarningIcon,
  Lock as LockIcon, CheckCircle as CheckCircleIcon, Error as ErrorIcon,
  Info as InfoIcon, Refresh as RefreshIcon,
} from '@mui/icons-material';
import {
  Box, Card, CardContent, Chip, CircularProgress, IconButton, Stack,
  Typography, useTheme,
} from '@mui/material';
import { useCallback, useEffect, useState } from 'react';

interface Stats {
  totalUsers: number;
  activeUsers: number;
  adminCount: number;
  lockedCount: number;
  criticalCount: number;
  warningCount: number;
  totalEvents: number;
  recent: { id: string; username: string; type: string; severity: EventSeverity; message: string; createdAt: string }[];
  bySeverity: { severity: EventSeverity; c: number }[];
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
      day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit',
    });
  } catch {
    return value;
  }
}

function KpiCard({ icon: Icon, label, value, accent, bg }: { icon: typeof PeopleIcon; label: string; value: number; accent: string; bg: string }) {
  return (
    <Card className="stat-card">
      <CardContent sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
        <Box className="stat-card-icon" sx={{ bgcolor: bg, color: accent }}>
          <Icon />
        </Box>
        <Box>
          <Typography sx={{ fontSize: '1.7rem', fontWeight: 800, letterSpacing: '-.04em', lineHeight: 1.1 }}>{value}</Typography>
          <Typography sx={{ fontSize: '.74rem', color: 'text.secondary' }}>{label}</Typography>
        </Box>
      </CardContent>
    </Card>
  );
}

export default function DashboardPage() {
  const theme = useTheme();
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/stats');
      if (res.ok) setStats(await res.json());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const maxSev = Math.max(1, ...(stats?.bySeverity.map((s) => s.c) || [1]));

  return (
    <AppShell>
      <Stack spacing={3} className="animate-in">
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap' }}>
          <Box>
            <Typography variant="h5" fontWeight={800}>Tableau de bord</Typography>
            <Typography variant="body2" color="text.secondary">Vue d&apos;ensemble de la sécurité des comptes</Typography>
          </Box>
          <IconButton onClick={load} disabled={loading} title="Actualiser">
            <RefreshIcon sx={{ animation: loading ? 'spin 1s linear infinite' : 'none', '@keyframes spin': { to: { transform: 'rotate(360deg)' } } }} />
          </IconButton>
        </Box>

        {loading && !stats ? (
          <Box sx={{ display: 'grid', placeItems: 'center', py: 8 }}><CircularProgress /></Box>
        ) : stats && (
          <>
            <Box className="kpi-grid">
              <KpiCard icon={PeopleIcon} label="Comptes totaux" value={stats.totalUsers} accent="#17669a" bg="#e0f2ff" />
              <KpiCard icon={ShieldIcon} label="Comptes actifs" value={stats.activeUsers} accent="#18764b" bg="#e1f5e9" />
              <KpiCard icon={WarningIcon} label="Alertes" value={stats.warningCount} accent="#a64e00" bg="#ffecd2" />
              <KpiCard icon={LockIcon} label="Comptes verrouillés" value={stats.lockedCount} accent="#a43157" bg="#fce4e9" />
            </Box>

            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1.4fr 1fr' }, gap: 3 }}>
              <Card>
                <CardContent>
                  <Typography variant="h6" fontWeight={750} sx={{ mb: 2 }}>Événements récents</Typography>
                  {stats.recent.length === 0 ? (
                    <Typography variant="body2" color="text.secondary">Aucun événement pour le moment.</Typography>
                  ) : (
                    <Stack spacing={1.5}>
                      {stats.recent.map((ev) => {
                        const meta = severityMeta[ev.severity] || severityMeta.info;
                        const Icon = meta.icon;
                        return (
                          <Box key={ev.id} sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
                            <Box sx={{ width: 30, height: 30, borderRadius: 2, display: 'grid', placeItems: 'center', bgcolor: meta.bg, color: meta.color, flexShrink: 0 }}>
                              <Icon sx={{ fontSize: 18 }} />
                            </Box>
                            <Box sx={{ minWidth: 0, flex: 1 }}>
                              <Typography sx={{ fontSize: '.8rem', fontWeight: 600 }} noWrap>{ev.message}</Typography>
                              <Typography sx={{ fontSize: '.7rem', color: 'text.secondary' }}>{ev.username} · {formatDate(ev.createdAt)}</Typography>
                            </Box>
                            <Chip size="small" label={meta.label} sx={{ bgcolor: meta.bg, color: meta.color, fontWeight: 700, fontSize: '.62rem' }} />
                          </Box>
                        );
                      })}
                    </Stack>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardContent>
                  <Typography variant="h6" fontWeight={750} sx={{ mb: 2 }}>Répartition par gravité</Typography>
                  <Stack spacing={2}>
                    {(['info', 'success', 'warning', 'critical'] as EventSeverity[]).map((sev) => {
                      const count = stats.bySeverity.find((s) => s.severity === sev)?.c || 0;
                      const meta = severityMeta[sev];
                      return (
                        <Box key={sev}>
                          <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                            <Typography sx={{ fontSize: '.76rem', fontWeight: 600 }}>{meta.label}</Typography>
                            <Typography sx={{ fontSize: '.76rem', fontWeight: 700 }}>{count}</Typography>
                          </Box>
                          <Box sx={{ height: 8, borderRadius: 8, bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,.08)' : 'rgba(0,0,0,.05)', overflow: 'hidden' }}>
                            <Box sx={{ height: '100%', width: `${(count / maxSev) * 100}%`, bgcolor: meta.color, borderRadius: 8, transition: 'width .4s' }} />
                          </Box>
                        </Box>
                      );
                    })}
                  </Stack>
                  <Box sx={{ mt: 3, pt: 2, borderTop: 1, borderColor: 'divider' }}>
                    <Typography sx={{ fontSize: '.76rem', color: 'text.secondary' }}>
                      Total événements : <strong>{stats.totalEvents}</strong> · Administrateurs : <strong>{stats.adminCount}</strong>
                    </Typography>
                  </Box>
                </CardContent>
              </Card>
            </Box>
          </>
        )}
      </Stack>
    </AppShell>
  );
}