'use client';

import { useAuthStore } from '@/stores/authStore';
import {
  Login as LoginIcon,
  ShieldOutlined, Visibility, VisibilityOff,
  PersonAdd,
} from '@mui/icons-material';
import {
  Alert, Avatar, Box, Button, Card, CardContent, CircularProgress, IconButton,
  InputAdornment, TextField, Typography, Link,
} from '@mui/material';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuthStore();
  const [isRegistering, setIsRegistering] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const autoLoginAttempted = useRef(false);

  const performLogin = async (loginUsername: string, loginPassword: string): Promise<boolean> => {
    const res = await fetch('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: loginUsername, password: loginPassword }),
    });
    const data = await res.json();
    if (!res.ok) return false;
    login(data.user);
    router.push('/');
    return true;
  };

  useEffect(() => {
    if (autoLoginAttempted.current) return;
    autoLoginAttempted.current = true;
    (async () => {
      setLoading(true);
      try {
        const ok = await performLogin('admin', 'admin123');
        if (!ok) {
          setError('Connectez-vous avec vos identifiants.');
        }
      } catch {
        setError('Connexion automatique impossible. Connectez-vous manuellement.');
      } finally {
        setLoading(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);
    try {
      if (isRegistering) {
        if (password !== confirmPassword) {
          setError('Les mots de passe ne correspondent pas');
          return;
        }
        const res = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Erreur lors de l'inscription");
          return;
        }
        // Connexion automatique après inscription puis redirection vers l'accueil
        const ok = await performLogin(username, password);
        if (!ok) {
          setSuccess('Compte créé avec succès ! Vous pouvez maintenant vous connecter.');
          setIsRegistering(false);
          setPassword('');
          setConfirmPassword('');
        }
      } else {
        const res = await fetch('/api/auth', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || 'Erreur de connexion');
          return;
        }
        login(data.user);
        router.push('/');
      }
    } catch {
      setError('Erreur de connexion au serveur');
    } finally {
      setLoading(false);
    }
  };

  const toggleMode = () => {
    setIsRegistering(!isRegistering);
    setError('');
    setSuccess('');
    setPassword('');
    setConfirmPassword('');
  };

  return (
    <Box
      sx={{
        height: '100dvh', overflowY: 'auto', py: 4, display: 'flex', alignItems: 'center', justifyContent: 'center',
        bgcolor: 'background.default',
        background: 'radial-gradient(ellipse at 20% 20%, var(--workspace-tint), transparent 60%), var(--workspace-bg)',
      }}
    >
      <Card sx={{ width: '100%', maxWidth: 420, mx: 2 }}>
        <CardContent sx={{ p: 4 }}>
          <Box sx={{ textAlign: 'center', mb: 4 }}>
            <Avatar sx={{ bgcolor: 'primary.main', width: 64, height: 64, mx: 'auto', mb: 2, borderRadius: 3 }}>
              <ShieldOutlined sx={{ fontSize: 32 }} />
            </Avatar>
            <Typography variant="h4" fontWeight={800}>Securiter Compte</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              {isRegistering ? 'Créer un compte' : 'Gestion de la sécurité des comptes'}
            </Typography>
          </Box>

          {error && <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>{error}</Alert>}
          {success && <Alert severity="success" sx={{ mb: 2, borderRadius: 2 }}>{success}</Alert>}

          <form onSubmit={handleSubmit}>
            <TextField
              fullWidth label="Nom d'utilisateur" value={username}
              onChange={(e) => setUsername(e.target.value)} sx={{ mb: 2 }} autoFocus required
            />
            <TextField
              fullWidth label="Mot de passe" type={showPassword ? 'text' : 'password'}
              value={password} onChange={(e) => setPassword(e.target.value)}
              sx={{ mb: isRegistering ? 2 : 3 }} required
              slotProps={{
                input: {
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton onClick={() => setShowPassword(!showPassword)} edge="end" size="small">
                        {showPassword ? <VisibilityOff /> : <Visibility />}
                      </IconButton>
                    </InputAdornment>
                  ),
                },
              }}
            />
            {isRegistering && (
              <TextField
                fullWidth label="Confirmer le mot de passe" type={showPassword ? 'text' : 'password'}
                value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} sx={{ mb: 3 }} required
              />
            )}
            <Button
              fullWidth type="submit" variant="contained" size="large" disabled={loading}
              startIcon={loading ? <CircularProgress size={20} /> : (isRegistering ? <PersonAdd /> : <LoginIcon />)}
              sx={{ py: 1.5, fontSize: '1rem' }}
            >
              {loading ? 'Chargement...' : (isRegistering ? "S'inscrire" : 'Se connecter')}
            </Button>
          </form>

          <Box sx={{ mt: 3, textAlign: 'center' }}>
            <Typography variant="body2" color="text.secondary">
              {isRegistering ? 'Déjà un compte ?' : 'Pas encore de compte ?'}
              <Link component="button" variant="body2" onClick={toggleMode} sx={{ ml: 1, fontWeight: 600 }}>
                {isRegistering ? 'Se connecter' : 'Créer un compte'}
              </Link>
            </Typography>
          </Box>
          {!isRegistering && (
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', textAlign: 'center', mt: 2 }}>
              Par défaut : admin / admin123
            </Typography>
          )}
        </CardContent>
      </Card>
    </Box>
  );
}