'use client';

import AppShell from '@/components/AppShell';
import { useAuthStore } from '@/stores/authStore';
import type { User } from '@/types';
import {
  Add as AddIcon, Delete as DeleteIcon, LockReset as ResetIcon,
  ToggleOff as DisableIcon, ToggleOn as EnableIcon, Refresh as RefreshIcon,
} from '@mui/icons-material';
import {
  Alert, Box, Button, Card, CardContent, Chip, CircularProgress, Dialog,
  DialogActions, DialogContent, DialogTitle, IconButton, MenuItem, Stack,
  TextField, Typography, useTheme,
} from '@mui/material';
import { useSnackbar } from 'notistack';
import { useCallback, useEffect, useState } from 'react';

type Role = 'admin' | 'manager' | 'user';

const roleLabels: Record<Role, string> = { admin: 'Administrateur', manager: 'Gestionnaire', user: 'Utilisateur' };

function formatDate(value?: string | null) {
  if (!value) return '—';
  try {
    return new Date(value + (value.endsWith('Z') ? '' : 'Z')).toLocaleString('fr-FR', {
      day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit',
    });
  } catch {
    return value;
  }
}

export default function ComptesPage() {
  const theme = useTheme();
  const { enqueueSnackbar } = useSnackbar();
  const currentUser = useAuthStore((s) => s.user);

  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [openCreate, setOpenCreate] = useState(false);
  const [openReset, setOpenReset] = useState<User | null>(null);
  const [openDelete, setOpenDelete] = useState<User | null>(null);
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({ username: '', password: '', email: '', role: 'user' as Role });
  const [newPassword, setNewPassword] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/comptes');
      if (res.ok) setUsers((await res.json()).users);
      else enqueueSnackbar('Erreur de chargement', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [enqueueSnackbar]);

  useEffect(() => { load(); }, [load]);

  const createAccount = async () => {
    setBusy(true);
    try {
      const res = await fetch('/api/comptes', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) { enqueueSnackbar(data.error || 'Erreur', { variant: 'error' }); return; }
      enqueueSnackbar('Compte créé', { variant: 'success' });
      setOpenCreate(false);
      setForm({ username: '', password: '', email: '', role: 'user' });
      load();
    } finally {
      setBusy(false);
    }
  };

  const patchUser = async (id: string, body: any, successMsg: string) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/comptes/${id}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) { enqueueSnackbar(data.error || 'Erreur', { variant: 'error' }); return; }
      enqueueSnackbar(successMsg, { variant: 'success' });
      load();
    } finally {
      setBusy(false);
    }
  };

  const deleteUser = async (u: User) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/comptes/${u.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) { enqueueSnackbar(data.error || 'Erreur', { variant: 'error' }); return; }
      enqueueSnackbar('Compte supprimé', { variant: 'success' });
      setOpenDelete(null);
      load();
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppShell>
      <Stack spacing={3} className="animate-in">
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap' }}>
          <Box>
            <Typography variant="h5" fontWeight={800}>Comptes</Typography>
            <Typography variant="body2" color="text.secondary">{users.length} compte(s) au total</Typography>
          </Box>
          <Stack direction="row" spacing={1}>
            <IconButton onClick={load} disabled={loading} title="Actualiser"><RefreshIcon /></IconButton>
            <Button variant="contained" startIcon={<AddIcon />} onClick={() => setOpenCreate(true)}>Nouveau compte</Button>
          </Stack>
        </Box>

        <Card>
          <CardContent>
            {loading ? (
              <Box sx={{ display: 'grid', placeItems: 'center', py: 6 }}><CircularProgress /></Box>
            ) : (
              <Box sx={{ overflowX: 'auto' }}>
                <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse' }}>
                  <Box component="thead">
                    <Box component="tr">
                      {['Utilisateur', 'Rôle', 'Statut', 'Dernière connexion', 'Actions'].map((h) => (
                        <Box component="th" key={h} sx={{
                          textAlign: 'left', fontWeight: 700, fontSize: '.66rem', letterSpacing: '.045em',
                          textTransform: 'uppercase', color: '#F4FAF7', bgcolor: 'var(--workspace-accent-deep)',
                          whiteSpace: 'nowrap', p: '15px 18px',
                          '&:first-of-type': { borderTopLeftRadius: 10 }, '&:last-of-type': { borderTopRightRadius: 10 },
                        }}>{h}</Box>
                      ))}
                    </Box>
                  </Box>
                  <Box component="tbody">
                    {users.map((u) => {
                      const isSelf = currentUser?.id === u.id;
                      const isDefaultAdmin = u.id === 'usr_admin';
                      return (
                        <Box component="tr" key={u.id} sx={{ '&:nth-of-type(even)': { bgcolor: theme.palette.mode === 'dark' ? 'rgba(255,255,255,.015)' : 'rgba(0,0,0,.012)' } }}>
                          <Box component="td" sx={{ p: '15px 18px', fontSize: '.79rem' }}>
                            <Typography sx={{ fontSize: '.82rem', fontWeight: 700 }}>{u.username}{isSelf ? ' (vous)' : ''}</Typography>
                            <Typography sx={{ fontSize: '.7rem', color: 'text.secondary' }}>{u.email || '—'}</Typography>
                          </Box>
                          <Box component="td" sx={{ p: '15px 18px' }}>
                            <Chip size="small" label={roleLabels[u.role]} />
                          </Box>
                          <Box component="td" sx={{ p: '15px 18px' }}>
                            <Chip
                              size="small"
                              label={u.isActive ? 'Actif' : 'Désactivé'}
                              color={u.isActive ? 'success' : 'default'}
                              variant="outlined"
                            />
                            {u.mustChangePassword ? (
                              <Chip size="small" label="MP à changer" color="warning" sx={{ ml: 0.5 }} />
                            ) : null}
                          </Box>
                          <Box component="td" sx={{ p: '15px 18px', fontSize: '.76rem', color: 'text.secondary' }}>
                            {formatDate(u.lastLoginAt)}
                          </Box>
                          <Box component="td" sx={{ p: '15px 18px' }}>
                            <Stack direction="row" spacing={0.5}>
                              <IconButton size="small" disabled={busy || isDefaultAdmin} title={u.isActive ? 'Désactiver' : 'Activer'}
                                onClick={() => patchUser(u.id, { isActive: !u.isActive }, u.isActive ? 'Compte désactivé' : 'Compte activé')}>
                                {u.isActive ? <DisableIcon fontSize="small" /> : <EnableIcon fontSize="small" />}
                              </IconButton>
                              <IconButton size="small" disabled={busy} title="Réinitialiser le mot de passe"
                                onClick={() => { setOpenReset(u); setNewPassword(''); }}>
                                <ResetIcon fontSize="small" />
                              </IconButton>
                              <IconButton size="small" disabled={busy || isDefaultAdmin} title="Supprimer" color="error"
                                onClick={() => setOpenDelete(u)}>
                                <DeleteIcon fontSize="small" />
                              </IconButton>
                            </Stack>
                          </Box>
                        </Box>
                      );
                    })}
                    {users.length === 0 && (
                      <Box component="tr"><Box component="td" colSpan={5} sx={{ p: 4, textAlign: 'center', color: 'text.secondary' }}>Aucun compte.</Box></Box>
                    )}
                  </Box>
                </Box>
              </Box>
            )}
          </CardContent>
        </Card>
      </Stack>

      {/* Create dialog */}
      <Dialog open={openCreate} onClose={() => setOpenCreate(false)} fullWidth maxWidth="xs">
        <DialogTitle>Nouveau compte</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField label="Nom d'utilisateur" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />
            <TextField label="Mot de passe" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} helperText="6 caractères minimum" />
            <TextField label="E-mail (optionnel)" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <TextField select label="Rôle" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
              <MenuItem value="user">Utilisateur</MenuItem>
              <MenuItem value="manager">Gestionnaire</MenuItem>
              <MenuItem value="admin">Administrateur</MenuItem>
            </TextField>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenCreate(false)}>Annuler</Button>
          <Button variant="contained" disabled={busy} onClick={createAccount}>Créer</Button>
        </DialogActions>
      </Dialog>

      {/* Reset password dialog */}
      <Dialog open={Boolean(openReset)} onClose={() => setOpenReset(null)} fullWidth maxWidth="xs">
        <DialogTitle>Réinitialiser le mot de passe</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Nouveau mot de passe pour <strong>{openReset?.username}</strong> (laisser vide pour « changeme123 »).
          </Typography>
          <TextField fullWidth label="Nouveau mot de passe" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
          <Alert severity="info" sx={{ mt: 2 }}>L&apos;utilisateur devra changer son mot de passe à la prochaine connexion.</Alert>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenReset(null)}>Annuler</Button>
          <Button variant="contained" disabled={busy} onClick={() => { if (openReset) { patchUser(openReset.id, { resetPassword: true, newPassword: newPassword || undefined }, 'Mot de passe réinitialisé'); setOpenReset(null); } }}>
            Réinitialiser
          </Button>
        </DialogActions>
      </Dialog>

      {/* Delete dialog */}
      <Dialog open={Boolean(openDelete)} onClose={() => setOpenDelete(null)} fullWidth maxWidth="xs">
        <DialogTitle>Supprimer le compte</DialogTitle>
        <DialogContent>
          <Alert severity="warning">Confirmer la suppression définitive du compte <strong>{openDelete?.username}</strong> ?</Alert>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenDelete(null)}>Annuler</Button>
          <Button color="error" variant="contained" disabled={busy} onClick={() => openDelete && deleteUser(openDelete)}>Supprimer</Button>
        </DialogActions>
      </Dialog>
    </AppShell>
  );
}