'use client';

import AppShell from '@/components/AppShell';
import { useAuthStore } from '@/stores/authStore';
import { THEME_COLORS, useThemeStore, type ThemeColor } from '@/stores/themeStore';
import { DarkMode as DarkIcon, LightMode as LightIcon, Save as SaveIcon } from '@mui/icons-material';
import {
  Box, Button, Card, CardContent, Stack, TextField, ToggleButton,
  ToggleButtonGroup, Typography,
} from '@mui/material';
import { useSnackbar } from 'notistack';
import { useState } from 'react';

export default function ParametresPage() {
  const { enqueueSnackbar } = useSnackbar();
  const user = useAuthStore((s) => s.user);
  const { mode, setTheme, accentColor, setAccentColor } = useThemeStore();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const changePassword = async () => {
    if (newPassword !== confirmPassword) {
      enqueueSnackbar('Les mots de passe ne correspondent pas', { variant: 'error' });
      return;
    }
    if (newPassword.length < 6) {
      enqueueSnackbar('Le mot de passe doit contenir au moins 6 caractères', { variant: 'error' });
      return;
    }
    if (!user) return;
    setBusy(true);
    try {
      const res = await fetch('/api/auth', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) { enqueueSnackbar(data.error || 'Erreur', { variant: 'error' }); return; }
      enqueueSnackbar('Mot de passe modifié', { variant: 'success' });
      setCurrentPassword(''); setNewPassword(''); setConfirmPassword('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppShell>
      <Stack spacing={3} className="animate-in" sx={{ maxWidth: 720 }}>
        <Box>
          <Typography variant="h5" fontWeight={800}>Paramètres</Typography>
          <Typography variant="body2" color="text.secondary">Personnalisez l&apos;application et la sécurité de votre compte</Typography>
        </Box>

        <Card>
          <CardContent>
            <Typography variant="h6" fontWeight={750} sx={{ mb: 2 }}>Apparence</Typography>
            <Stack spacing={2.5}>
              <Box>
                <Typography sx={{ fontSize: '.8rem', fontWeight: 600, mb: 1 }}>Thème</Typography>
                <ToggleButtonGroup exclusive value={mode} onChange={(_, v) => v && setTheme(v)}>
                  <ToggleButton value="light"><LightIcon sx={{ mr: 1, fontSize: 18 }} /> Clair</ToggleButton>
                  <ToggleButton value="dark"><DarkIcon sx={{ mr: 1, fontSize: 18 }} /> Sombre</ToggleButton>
                </ToggleButtonGroup>
              </Box>
              <Box>
                <Typography sx={{ fontSize: '.8rem', fontWeight: 600, mb: 1 }}>Couleur d&apos;accent</Typography>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                  {(Object.keys(THEME_COLORS) as ThemeColor[]).map((key) => (
                    <ToggleButton
                      key={key} value={key} selected={accentColor === key}
                      onChange={() => setAccentColor(key)}
                      sx={{ width: 34, height: 34, p: 0, borderRadius: '50% !important', bgcolor: THEME_COLORS[key].main,
                        '&.Mui-selected': { boxShadow: '0 0 0 3px var(--workspace-tint)' } }}
                      title={THEME_COLORS[key].label}
                    />
                  ))}
                </Box>
              </Box>
            </Stack>
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <Typography variant="h6" fontWeight={750} sx={{ mb: 2 }}>Changer mon mot de passe</Typography>
            <Stack spacing={2}>
              <TextField label="Mot de passe actuel" type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
              <TextField label="Nouveau mot de passe" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} helperText="6 caractères minimum" />
              <TextField label="Confirmer le nouveau mot de passe" type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
              <Box>
                <Button variant="contained" startIcon={<SaveIcon />} disabled={busy} onClick={changePassword}>Enregistrer</Button>
              </Box>
            </Stack>
          </CardContent>
        </Card>
      </Stack>
    </AppShell>
  );
}