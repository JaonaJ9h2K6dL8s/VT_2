'use client';

import { useAuthStore } from '@/stores/authStore';
import { useThemeStore } from '@/stores/themeStore';
import type { UserRole } from '@/types';
import {
  Dashboard as DashboardIcon,
  People as PeopleIcon,
  Security as SecurityIcon,
  Settings as SettingsIcon,
  UploadFile as UploadIcon,
  AccountBalanceWallet as WalletIcon,
  Brightness4 as DarkIcon,
  Brightness7 as LightIcon,
  Logout as LogoutIcon,
  Menu as MenuIcon,
  ShieldOutlined,
  ChevronLeft as ChevronLeftIcon,
} from '@mui/icons-material';
import {
  Avatar, Box, Chip, Divider, Drawer, IconButton, List, ListItemButton,
  ListItemIcon, ListItemText, Menu, MenuItem, Toolbar, Typography, useMediaQuery,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

const DRAWER_WIDTH = 248;

const NAV: { href: string; label: string; icon: typeof DashboardIcon; roles?: UserRole[] }[] = [
  { href: '/dashboard', label: 'Tableau de bord', icon: DashboardIcon },
  { href: '/comptes', label: 'Comptes', icon: PeopleIcon },
  { href: '/evenements', label: 'Journal de sécurité', icon: SecurityIcon },
  { href: '/import', label: 'Importer un rapport', icon: UploadIcon },
  { href: '/compte-a-rendre', label: 'Compte à rendre', icon: WalletIcon },
  { href: '/parametres', label: 'Paramètres', icon: SettingsIcon },
];

export default function AppShell({ children }: { children: React.ReactNode }) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));
  const router = useRouter();
  const pathname = usePathname();
  const { user, logout, hasHydrated, isAuthenticated } = useAuthStore();
  const { mode, toggleTheme } = useThemeStore();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);

  useEffect(() => {
    if (!hasHydrated) return;
    if (!isAuthenticated) router.replace('/login');
  }, [hasHydrated, isAuthenticated, router]);

  const handleLogout = () => {
    logout();
    setAnchorEl(null);
    router.replace('/login');
  };

  const roleLabel = user?.role === 'admin' ? 'Administrateur' : user?.role === 'manager' ? 'Gestionnaire' : 'Utilisateur';

  const drawerContent = (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <Toolbar sx={{ gap: 1.5, px: 2, py: 1.5, minHeight: `${64}px !important` }}>
        <Avatar sx={{ bgcolor: 'primary.main', width: 38, height: 38, borderRadius: 2.5 }}>
          <ShieldOutlined sx={{ fontSize: 22 }} />
        </Avatar>
        <Box sx={{ minWidth: 0 }}>
          <Typography sx={{ fontWeight: 800, fontSize: '.95rem', lineHeight: 1.1, letterSpacing: '-.02em' }}>
            Securiter Compte
          </Typography>
          <Typography sx={{ fontSize: '.66rem', color: 'text.secondary' }}>
            Sécurité des comptes
          </Typography>
        </Box>
      </Toolbar>
      <Divider />
      <List sx={{ px: 1, py: 1.5, flex: 1 }}>
        {NAV.filter((n) => !n.roles || (user && n.roles.includes(user.role))).map((item) => {
          const selected = pathname === item.href;
          const Icon = item.icon;
          return (
            <ListItemButton
              key={item.href}
              selected={selected}
              onClick={() => {
                router.push(item.href);
                if (isMobile) setMobileOpen(false);
              }}
              sx={{ mb: 0.5 }}
            >
              <ListItemIcon sx={{ minWidth: 40, color: selected ? 'primary.main' : 'text.secondary' }}>
                <Icon fontSize="small" />
              </ListItemIcon>
              <ListItemText primary={item.label} primaryTypographyProps={{ fontSize: '.82rem', fontWeight: selected ? 750 : 600 }} />
            </ListItemButton>
          );
        })}
      </List>
      <Divider />
      <Box sx={{ p: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Avatar sx={{ width: 36, height: 36, bgcolor: 'primary.main', fontSize: '.85rem' }}>
            {user?.username?.slice(0, 2).toUpperCase() || 'SC'}
          </Avatar>
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Typography sx={{ fontSize: '.8rem', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {user?.username || 'Invité'}
            </Typography>
            <Typography sx={{ fontSize: '.68rem', color: 'text.secondary' }}>{roleLabel}</Typography>
          </Box>
        </Box>
      </Box>
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', height: '100dvh', bgcolor: 'background.default' }}>
      <Box component="aside" className="workspace-sidebar" sx={{ width: DRAWER_WIDTH, flexShrink: 0, display: { xs: 'none', md: 'block' }, bgcolor: 'background.paper' }}>
        {drawerContent}
      </Box>

      <Drawer
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        ModalProps={{ keepMounted: true }}
        sx={{ display: { xs: 'block', md: 'none' }, '& .MuiDrawer-paper': { width: DRAWER_WIDTH, boxSizing: 'border-box' } }}
      >
        {drawerContent}
      </Drawer>

      <Box className="shell-main" sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', height: '100dvh', overflow: 'hidden' }}>
        <Box
          className="workspace-header"
          component="header"
          sx={{
            display: 'flex', alignItems: 'center', gap: 1.5, px: { xs: 2, md: 3 }, py: 1.5,
            borderBottom: 1, borderColor: 'divider', bgcolor: 'background.paper',
          }}
        >
          <IconButton onClick={() => setMobileOpen(true)} sx={{ display: { md: 'none' } }} edge="start">
            <MenuIcon />
          </IconButton>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography sx={{ fontWeight: 800, fontSize: '1.05rem', letterSpacing: '-.02em' }} noWrap>
              {NAV.find((n) => n.href === pathname)?.label || 'Securiter Compte'}
            </Typography>
          </Box>
          {user && (
            <Chip
              size="small"
              label={roleLabel}
              sx={{ display: { xs: 'none', sm: 'inline-flex' } }}
            />
          )}
          <IconButton onClick={toggleTheme} title="Changer de thème">
            {mode === 'dark' ? <LightIcon /> : <DarkIcon />}
          </IconButton>
          <IconButton onClick={(e) => setAnchorEl(e.currentTarget)} title="Menu compte">
            <Avatar sx={{ width: 32, height: 32, bgcolor: 'primary.main', fontSize: '.8rem' }}>
              {user?.username?.slice(0, 2).toUpperCase() || 'SC'}
            </Avatar>
          </IconButton>
          <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={() => setAnchorEl(null)}>
            <MenuItem disabled sx={{ opacity: 1 }}>
              <Box>
                <Typography sx={{ fontSize: '.82rem', fontWeight: 700 }}>{user?.username}</Typography>
                <Typography sx={{ fontSize: '.7rem', color: 'text.secondary' }}>{roleLabel}</Typography>
              </Box>
            </MenuItem>
            <Divider />
            <MenuItem onClick={() => { setAnchorEl(null); router.push('/parametres'); }}>
              <ListItemIcon><SettingsIcon fontSize="small" /></ListItemIcon>
              Paramètres
            </MenuItem>
            <MenuItem onClick={handleLogout}>
              <ListItemIcon><LogoutIcon fontSize="small" /></ListItemIcon>
              Se déconnecter
            </MenuItem>
          </Menu>
        </Box>

        <Box className="page-scroll" sx={{ flex: 1, overflowY: 'auto', p: { xs: 2, md: 3 } }}>
          {children}
        </Box>
      </Box>
    </Box>
  );
}