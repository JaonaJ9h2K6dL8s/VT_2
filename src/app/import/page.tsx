'use client';

import AppShell from '@/components/AppShell';
import { Delete as DeleteIcon, UploadFile as UploadIcon, Refresh as RefreshIcon } from '@mui/icons-material';
import {
  Alert, Box, Button, Card, CardContent, Chip, CircularProgress, Dialog,
  DialogActions, DialogContent, DialogTitle, FormControl, IconButton, InputLabel,
  MenuItem, Select, Stack, Typography,
} from '@mui/material';
import { useSnackbar } from 'notistack';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import JSZip from 'jszip';
import * as XLSX from 'xlsx';

interface ReportItem {
  productName: string; variantSize?: string; variantColor?: string;
  quantity: number; unitPrice: number; totalPrice: number;
}
interface ReportOrder {
  orderNumber: string; clientName: string; clientPhone?: string; shippingAddress?: string;
  deliveryDate?: string; deliveryPerson?: string; status?: string; statusLabel?: string;
  paymentMethod?: string; totalAmount: number; items: ReportItem[];
}
interface Report {
  format?: string; exportedAt?: string; companyName?: string;
  period?: { from?: string; to?: string }; deliveryPerson?: string;
  summary?: { orderCount?: number; totalAmount?: number; totalItems?: number };
  orders: ReportOrder[];
}
interface ImportRow {
  id: string; filename: string; companyName: string; periodFrom: string; periodTo: string;
  deliveryPerson: string; orderCount: number; totalAmount: number; totalItems: number; createdAt: string;
}

const money = (n: number) => `${(n || 0).toLocaleString('fr-FR')} Ar`;
const PAYMENT_LABELS: Record<string, string> = {
  espece: 'Espèce', mvola: 'MVola', orange_money: 'Orange Money', airtel_money: 'Airtel Money',
};
const paymentLabel = (m?: string) => (m ? PAYMENT_LABELS[m] || m : '—');
const personOf = (o: ReportOrder, r: Report) => o.deliveryPerson || r.deliveryPerson || '—';

export default function ImportPage() {
  const { enqueueSnackbar } = useSnackbar();
  const inputRef = useRef<HTMLInputElement>(null);

  const [report, setReport] = useState<Report | null>(null);
  const [filename, setFilename] = useState('');
  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);

  const [payFilter, setPayFilter] = useState('all');
  const [personFilter, setPersonFilter] = useState('all');

  const [history, setHistory] = useState<ImportRow[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [viewing, setViewing] = useState<ImportRow | null>(null);

  const loadHistory = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const res = await fetch('/api/import');
      if (res.ok) setHistory((await res.json()).imports);
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => { loadHistory(); }, [loadHistory]);

  const handleFile = async (file: File) => {
    setParsing(true);
    setReport(null);
    setSavedId(null);
    setPayFilter('all');
    setPersonFilter('all');
    setFilename(file.name);
    try {
      if (/\.pdf$/i.test(file.name)) {
        const parsed = await parsePdf(file);
        setReport(parsed);
        enqueueSnackbar('Rapport PDF lu avec succès', { variant: 'success' });
        return;
      }
      if (/\.xlsx$/i.test(file.name)) {
        const parsed = await parseExcel(file);
        setReport(parsed);
        enqueueSnackbar('Rapport Excel lu avec succès', { variant: 'success' });
        return;
      }
      const zip = await JSZip.loadAsync(file);
      const jsonName = Object.keys(zip.files).find((n) => /rapport\.json$/i.test(n))
        || Object.keys(zip.files).find((n) => /\.json$/i.test(n) && !/manifest/i.test(n));
      if (!jsonName) throw new Error('Aucun fichier rapport.json trouvé dans le .zip');
      const content = await zip.files[jsonName].async('string');
      const parsed = JSON.parse(content);
      if (!Array.isArray(parsed.orders)) throw new Error('Le rapport ne contient pas de liste de commandes');
      setReport(parsed);
      enqueueSnackbar('Rapport lu avec succès', { variant: 'success' });
    } catch (e) {
      enqueueSnackbar(e instanceof Error ? e.message : 'Impossible de lire le fichier', { variant: 'error' });
    } finally {
      setParsing(false);
    }
  };

  const saveImport = async () => {
    if (!report) return;
    setSaving(true);
    try {
      const res = await fetch('/api/import', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filename, report }),
      });
      const data = await res.json();
      if (!res.ok) { enqueueSnackbar(data.error || 'Erreur', { variant: 'error' }); return; }
      setSavedId(data.id);
      enqueueSnackbar('Rapport enregistré dans la base', { variant: 'success' });
      loadHistory();
    } finally {
      setSaving(false);
    }
  };

  const deleteImport = async (id: string) => {
    try {
      const res = await fetch(`/api/import/${id}`, { method: 'DELETE' });
      if (res.ok) { enqueueSnackbar('Rapport supprimé', { variant: 'success' }); setViewing(null); loadHistory(); }
    } catch { enqueueSnackbar('Erreur suppression', { variant: 'error' }); }
  };

  const paymentMethods = useMemo(() => {
    if (!report) return [];
    return Array.from(new Set(report.orders.map((o) => o.paymentMethod || '').filter(Boolean)));
  }, [report]);

  const persons = useMemo(() => {
    if (!report) return [];
    return Array.from(new Set(report.orders.map((o) => personOf(o, report)).filter((p) => p && p !== '—')));
  }, [report]);

  const filteredOrders = useMemo(() => {
    if (!report) return [];
    return report.orders.filter((o) => {
      if (payFilter !== 'all' && (o.paymentMethod || '') !== payFilter) return false;
      if (personFilter !== 'all' && personOf(o, report) !== personFilter) return false;
      return true;
    });
  }, [report, payFilter, personFilter]);

  const perPerson = useMemo(() => {
    const map = new Map<string, { count: number; total: number; cash: number }>();
    filteredOrders.forEach((o) => {
      const p = personOf(o, report!);
      const cur = map.get(p) || { count: 0, total: 0, cash: 0 };
      cur.count += 1;
      cur.total += Number(o.totalAmount) || 0;
      if ((o.paymentMethod || '') === 'espece') cur.cash += Number(o.totalAmount) || 0;
      map.set(p, cur);
    });
    return Array.from(map.entries());
  }, [filteredOrders, report]);

  const filteredTotal = filteredOrders.reduce((s, o) => s + (Number(o.totalAmount) || 0), 0);
  const filteredCash = filteredOrders.filter((o) => (o.paymentMethod || '') === 'espece').reduce((s, o) => s + (Number(o.totalAmount) || 0), 0);

  return (
    <AppShell>
      <Stack spacing={3} className="animate-in">
        <Box>
          <Typography variant="h5" fontWeight={800}>Importer un rapport (.zip)</Typography>
          <Typography variant="body2" color="text.secondary">
            Sélectionnez le fichier .zip, .xlsx ou .pdf exporté depuis « Vente en ligne → Livraison journalière → Exporter les données / Excel / PDF ».
          </Typography>
        </Box>

        <Card>
          <CardContent>
            <input
              ref={inputRef} type="file" accept=".zip,application/zip,.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,.pdf,application/pdf" hidden
              onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); e.target.value = ''; }}
            />
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems="center">
              <Button variant="contained" startIcon={<UploadIcon />} disabled={parsing} onClick={() => inputRef.current?.click()}>
                Choisir un fichier .zip / .xlsx / .pdf
              </Button>
              {filename && <Typography variant="body2" color="text.secondary">{filename}</Typography>}
              {parsing && <CircularProgress size={22} />}
            </Stack>
          </CardContent>
        </Card>

        {report && (
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, gap: 2, flexWrap: 'wrap' }}>
                <Typography variant="h6" fontWeight={750}>Aperçu du rapport</Typography>
                {savedId ? (
                  <Chip color="success" label="Enregistré" />
                ) : (
                  <Button variant="contained" disabled={saving} onClick={saveImport}>
                    {saving ? 'Enregistrement...' : 'Enregistrer dans la base'}
                  </Button>
                )}
              </Box>

              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, gap: 2, mb: 3 }}>
                <Info label="Entreprise" value={report.companyName || '—'} />
                <Info label="Période" value={`${report.period?.from || '?'} → ${report.period?.to || '?'}`} />
                <Info label="Livreur (rapport)" value={report.deliveryPerson || '—'} />
              </Box>

              {/* Triage */}
              <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', mb: 3 }}>
                <FormControl size="small" sx={{ minWidth: 200 }}>
                  <InputLabel>Mode de paiement</InputLabel>
                  <Select value={payFilter} label="Mode de paiement" onChange={(e) => setPayFilter(e.target.value)}>
                    <MenuItem value="all">Tous les modes</MenuItem>
                    {paymentMethods.map((m) => <MenuItem key={m} value={m}>{paymentLabel(m)}</MenuItem>)}
                  </Select>
                </FormControl>
                <FormControl size="small" sx={{ minWidth: 200 }}>
                  <InputLabel>Livreur</InputLabel>
                  <Select value={personFilter} label="Livreur" onChange={(e) => setPersonFilter(e.target.value)}>
                    <MenuItem value="all">Tous les livreurs</MenuItem>
                    {persons.map((p) => <MenuItem key={p} value={p}>{p}</MenuItem>)}
                  </Select>
                </FormControl>
              </Box>

              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, gap: 2, mb: 3 }}>
                <Info label="Commandes filtrées" value={String(filteredOrders.length)} />
                <Info label="Montant filtré" value={money(filteredTotal)} />
                <Info label="Dont espèces" value={money(filteredCash)} />
              </Box>

              {/* Tri par livreur */}
              {perPerson.length > 0 && (
                <Box sx={{ mb: 3 }}>
                  <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1 }}>Répartition par livreur</Typography>
                  <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(3, 1fr)' }, gap: 2 }}>
                    {perPerson.map(([p, v]) => (
                      <Box key={p} sx={{ p: 2, borderRadius: 3, bgcolor: 'var(--workspace-soft)' }}>
                        <Typography sx={{ fontSize: '.82rem', fontWeight: 700 }}>{p}</Typography>
                        <Typography sx={{ fontSize: '.72rem', color: 'text.secondary', mt: 0.5 }}>
                          {v.count} commande(s) · {money(v.total)}
                        </Typography>
                        <Typography sx={{ fontSize: '.72rem', color: 'text.secondary' }}>
                          Espèces : {money(v.cash)}
                        </Typography>
                      </Box>
                    ))}
                  </Box>
                </Box>
              )}

              <Box sx={{ overflowX: 'auto' }}>
                <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse', minWidth: 820 }}>
                  <Box component="thead">
                    <Box component="tr">
                      {['N° Commande', 'Client', 'Livreur', 'Mode', 'Livraison', 'Statut', 'Montant'].map((h) => (
                        <Box component="th" key={h} sx={{
                          textAlign: 'left', fontWeight: 700, fontSize: '.66rem', letterSpacing: '.045em', textTransform: 'uppercase',
                          color: '#F4FAF7', bgcolor: 'var(--workspace-accent-deep)', whiteSpace: 'nowrap', p: '14px 16px',
                        }}>{h}</Box>
                      ))}
                    </Box>
                  </Box>
                  <Box component="tbody">
                    {filteredOrders.map((o, idx) => (
                      <Box component="tr" key={o.orderNumber || idx}>
                        <Box component="td" sx={{ p: '14px 16px', fontSize: '.78rem', fontWeight: 600 }}>{o.orderNumber}</Box>
                        <Box component="td" sx={{ p: '14px 16px', fontSize: '.78rem' }}>{o.clientName}</Box>
                        <Box component="td" sx={{ p: '14px 16px', fontSize: '.76rem' }}>{personOf(o, report)}</Box>
                        <Box component="td" sx={{ p: '14px 16px' }}><Chip size="small" label={paymentLabel(o.paymentMethod)} /></Box>
                        <Box component="td" sx={{ p: '14px 16px', fontSize: '.76rem' }}>{o.deliveryDate || '—'}</Box>
                        <Box component="td" sx={{ p: '14px 16px' }}><Chip size="small" label={o.statusLabel || o.status || '—'} /></Box>
                        <Box component="td" sx={{ p: '14px 16px', fontSize: '.78rem', fontWeight: 600 }}>{money(o.totalAmount)}</Box>
                      </Box>
                    ))}
                    {filteredOrders.length === 0 && (
                      <Box component="tr"><Box component="td" colSpan={7} sx={{ p: 4, textAlign: 'center', color: 'text.secondary' }}>Aucune commande pour ce filtre.</Box></Box>
                    )}
                  </Box>
                </Box>
              </Box>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardContent>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
              <Typography variant="h6" fontWeight={750}>Historique des imports</Typography>
              <IconButton onClick={loadHistory} disabled={loadingHistory}><RefreshIcon /></IconButton>
            </Box>
            {loadingHistory ? (
              <Box sx={{ display: 'grid', placeItems: 'center', py: 4 }}><CircularProgress /></Box>
            ) : history.length === 0 ? (
              <Alert severity="info">Aucun rapport importé pour le moment.</Alert>
            ) : (
              <Stack spacing={1}>
                {history.map((h) => (
                  <Box key={h.id} sx={{ display: 'flex', alignItems: 'center', gap: 2, p: 1.5, borderRadius: 3, bgcolor: 'var(--workspace-soft)' }}>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography sx={{ fontSize: '.82rem', fontWeight: 600 }} noWrap>{h.filename}</Typography>
                      <Typography sx={{ fontSize: '.7rem', color: 'text.secondary' }}>
                        {h.companyName || '—'} · {h.orderCount} commande(s) · {money(h.totalAmount)}
                      </Typography>
                    </Box>
                    <Button size="small" onClick={() => setViewing(h)}>Voir</Button>
                    <IconButton size="small" color="error" onClick={() => deleteImport(h.id)}><DeleteIcon fontSize="small" /></IconButton>
                  </Box>
                ))}
              </Stack>
            )}
          </CardContent>
        </Card>
      </Stack>

      <Dialog open={Boolean(viewing)} onClose={() => setViewing(null)} fullWidth maxWidth="md">
        <DialogTitle>{viewing?.filename}</DialogTitle>
        <DialogContent dividers>
          {viewing && <ViewingReport id={viewing.id} />}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setViewing(null)}>Fermer</Button>
        </DialogActions>
      </Dialog>
    </AppShell>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <Box sx={{ p: 2, borderRadius: 3, bgcolor: 'var(--workspace-soft)' }}>
      <Typography sx={{ fontSize: '.66rem', textTransform: 'uppercase', letterSpacing: '.08em', color: 'text.secondary', fontWeight: 700 }}>{label}</Typography>
      <Typography sx={{ fontSize: '.9rem', fontWeight: 700, mt: 0.5 }}>{value}</Typography>
    </Box>
  );
}

function ViewingReport({ id }: { id: string }) {
  const [report, setReport] = useState<Report | null>(null);
  useEffect(() => {
    fetch(`/api/import/${id}`).then((r) => r.json()).then((d) => setReport(d.report)).catch(() => setReport(null));
  }, [id]);
  if (!report) return <CircularProgress />;
  const total = report.orders.reduce((s, o) => s + (Number(o.totalAmount) || 0), 0);
  return (
    <Stack spacing={2}>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, gap: 2 }}>
        <Info label="Entreprise" value={report.companyName || '—'} />
        <Info label="Période" value={`${report.period?.from || '?'} → ${report.period?.to || '?'}`} />
        <Info label="Montant total" value={money(total)} />
      </Box>
      <Box sx={{ overflowX: 'auto' }}>
        <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse', minWidth: 720 }}>
          <Box component="thead">
            <Box component="tr">
              {['N° Commande', 'Client', 'Livreur', 'Mode', 'Statut', 'Montant'].map((h) => (
                <Box component="th" key={h} sx={{ textAlign: 'left', fontWeight: 700, fontSize: '.66rem', textTransform: 'uppercase', color: '#F4FAF7', bgcolor: 'var(--workspace-accent-deep)', p: '14px 16px' }}>{h}</Box>
              ))}
            </Box>
          </Box>
          <Box component="tbody">
            {report.orders.map((o, idx) => (
              <Box component="tr" key={o.orderNumber || idx}>
                <Box component="td" sx={{ p: '14px 16px', fontSize: '.78rem', fontWeight: 600 }}>{o.orderNumber}</Box>
                <Box component="td" sx={{ p: '14px 16px', fontSize: '.78rem' }}>{o.clientName}</Box>
                <Box component="td" sx={{ p: '14px 16px', fontSize: '.76rem' }}>{personOf(o, report)}</Box>
                <Box component="td" sx={{ p: '14px 16px' }}><Chip size="small" label={paymentLabel(o.paymentMethod)} /></Box>
                <Box component="td" sx={{ p: '14px 16px' }}><Chip size="small" label={o.statusLabel || o.status || '—'} /></Box>
                <Box component="td" sx={{ p: '14px 16px', fontSize: '.78rem', fontWeight: 600 }}>{money(o.totalAmount)}</Box>
              </Box>
            ))}
          </Box>
        </Box>
      </Box>
    </Stack>
  );
}

const HEADER_ALIASES: Record<string, string[]> = {
  orderNumber: ['n° commande', 'n commande', 'commande', 'ordernumber', 'order number', 'numero commande'],
  clientName: ['client', 'clientname', 'nom client', 'name'],
  clientPhone: ['contact', 'telephone', 'phone', 'clientphone'],
  deliveryDate: ['date livraison', 'datelivraison', 'deliverydate', 'date'],
  shippingAddress: ['adresse livraison', 'adresselivraison', 'shippingaddress', 'adresse'],
  deliveryPerson: ['livreur', 'deliveryperson', 'livreur '],
  paymentMethod: ['mode de paiement', 'paiement', 'paymentmethod', 'mode'],
  statusLabel: ['statut', 'status', 'statuslabel'],
  totalAmount: ['montant', 'total', 'totalamount', 'montant total', 'prix'],
  items: ['articles', 'items', 'produits'],
};

function normalizeHeader(h: string): string {
  return String(h || '').toLowerCase().trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function parseAmount(v: unknown): number {
  if (typeof v === 'number') return v;
  const s = String(v ?? '').replace(/[^0-9.,-]/g, '').replace(/\s/g, '');
  if (!s) return 0;
  const n = Number(s.replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
}

function normalizePayment(v: unknown): string {
  const s = normalizeHeader(String(v ?? ''));
  if (!s) return 'espece';
  if (s.includes('espece') || s.includes('cash')) return 'espece';
  if (s.includes('mvola')) return 'mvola';
  if (s.includes('orange')) return 'orange_money';
  if (s.includes('airtel')) return 'airtel_money';
  return s;
}

async function parseExcel(file: File): Promise<Report> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const aoa = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });

  // Detect the header row (the real column titles may start after title rows)
  let headerIdx = -1;
  for (let i = 0; i < aoa.length; i++) {
    const row = (aoa[i] as unknown[]).map((c) => normalizeHeader(String(c ?? '')));
    const matches = row.filter((c) => c && ALL_ALIASES.includes(c)).length;
    if (matches >= 2) { headerIdx = i; break; }
  }
  if (headerIdx === -1) throw new Error('En-têtes introuvables dans le fichier Excel');

  const headers = (aoa[headerIdx] as unknown[]).map((c) => normalizeHeader(String(c ?? '')));
  const col: Record<string, number> = {};
  for (const [key, aliases] of Object.entries(HEADER_ALIASES)) {
    const idx = headers.findIndex((h) => aliases.includes(h));
    if (idx >= 0) col[key] = idx;
  }

  const orders: ReportOrder[] = [];
  for (let i = headerIdx + 1; i < aoa.length; i++) {
    const row = (aoa[i] as unknown[]) || [];
    if (row.every((c) => c === '' || c === null || c === undefined)) continue;
    const cell = (k: string): unknown => (col[k] !== undefined ? row[col[k]] : '');
    const orderNumber = String(cell('orderNumber') ?? '').trim();
    const clientName = String(cell('clientName') ?? '').trim();
    if (!orderNumber && !clientName) continue;

    const amount = parseAmount(cell('totalAmount'));
    const itemsRaw = String(cell('items') ?? '').trim();
    const items: ReportItem[] = itemsRaw
      ? [{ productName: itemsRaw, quantity: 1, unitPrice: 0, totalPrice: amount }]
      : [];

    orders.push({
      orderNumber: orderNumber || `LIV-${String(orders.length + 1).padStart(3, '0')}`,
      clientName: clientName || '—',
      clientPhone: String(cell('clientPhone') ?? ''),
      deliveryDate: String(cell('deliveryDate') ?? ''),
      shippingAddress: String(cell('shippingAddress') ?? ''),
      deliveryPerson: String(cell('deliveryPerson') ?? ''),
      paymentMethod: normalizePayment(cell('paymentMethod')),
      status: String(cell('statusLabel') ?? ''),
      statusLabel: String(cell('statusLabel') ?? ''),
      totalAmount: amount,
      items,
    });
  }

  if (orders.length === 0) throw new Error('Aucune ligne de commande trouvée dans le fichier Excel');

  const totalAmount = orders.reduce((s, o) => s + o.totalAmount, 0);
  return {
    format: 'securiter-compte-report',
    version: 1,
    exportedAt: new Date().toISOString(),
    companyName: 'Import Excel',
    summary: { orderCount: orders.length, totalAmount, totalItems: 0 },
    orders,
  };
}

const ALL_ALIASES: string[] = Array.from(new Set(Object.values(HEADER_ALIASES).flat()));

const ORDER_START = /^[A-Za-z0-9]+-[A-Za-z0-9]+$/;

function parsePdfAmount(v: unknown): number {
  const s = String(v ?? '').replace(/[^0-9.,]/g, '');
  if (!s) return 0;
  if (/^\d{1,3}(\.\d{3})+$/.test(s)) return Number(s.replace(/\./g, ''));
  return Number(s.replace(',', '.')) || 0;
}

interface PdfItem { str: string; x: number; y: number }

async function parsePdf(file: File): Promise<Report> {
  const pdfjs: any = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = '/pdf.worker.min.mjs';
  const data = await file.arrayBuffer();
  const doc = await pdfjs.getDocument({ data }).promise;

  let colX: number[] | null = null;
  const orders: ReportOrder[] = [];
  let stop = false;
  let deliveryPerson = '';
  let companyName = '';

  for (let p = 1; p <= doc.numPages && !stop; p++) {
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    const items: PdfItem[] = (content.items as any[])
      .filter((it) => it && typeof it.str === 'string' && it.str.trim())
      .map((it) => ({ str: it.str.trim(), x: it.transform[4], y: it.transform[5] }));

    if (!companyName && p === 1 && items.length) {
      const top = items.reduce((a, b) => (b.y > a.y ? b : a));
      if (top && top.str && !/rapport|periode|période|livreur/i.test(top.str)) {
        companyName = top.str.trim();
      }
    }

    if (!deliveryPerson) {
      for (const it of items) {
        const m = it.str.match(/livreur\s*:?\s*([^\s|]+)/i);
        if (m && m[1]) { deliveryPerson = m[1].trim(); break; }
      }
    }

    // Detect column x positions from the header line (once)
    if (!colX) {
      const byY = new Map<number, PdfItem[]>();
      for (const it of items) {
        const k = Math.round(it.y);
        let key = k;
        for (const kk of byY.keys()) { if (Math.abs(kk - it.y) <= 3) { key = kk; break; } }
        if (!byY.has(key)) byY.set(key, []);
        byY.get(key)!.push(it);
      }
      for (const arr of byY.values()) {
        const strs = arr.map((a) => a.str);
        if (strs.includes('N°') && strs.some((s) => normalizeHeader(s).includes('montant'))) {
          colX = arr.sort((a, b) => a.x - b.x).map((a) => a.x);
          break;
        }
      }
    }
    if (!colX || colX.length < 2) continue;
    const colCount = colX.length;
    const colOf = (x: number) => { let c = 0; for (let i = 0; i < colX!.length; i++) if (x >= colX![i] - 2) c = i; return c; };

    // Group items into visual rows
    const rowMap = new Map<number, PdfItem[]>();
    for (const it of items) {
      let key = Math.round(it.y);
      for (const kk of rowMap.keys()) { if (Math.abs(kk - it.y) <= 3) { key = kk; break; } }
      if (!rowMap.has(key)) rowMap.set(key, []);
      rowMap.get(key)!.push(it);
    }
    const rowKeys = Array.from(rowMap.keys()).sort((a, b) => b - a);
    for (const k of rowKeys) {
      const cells: string[] = Array(colCount).fill('');
      rowMap.get(k)!.sort((a, b) => a.x - b.x).forEach((it) => {
        const c = colOf(it.x);
        cells[c] = cells[c] ? `${cells[c]} ${it.str}` : it.str;
      });
      const c0 = normalizeHeader(cells[0] || '');
      if (orders.length && (c0.includes('produit') || c0.includes('variante'))) { stop = true; break; }

      const isNewOrder = cells[0] && ORDER_START.test(cells[0]) && (cells[1] || !orders.length);
      if (isNewOrder) {
        orders.push(cells.slice());
      } else if (orders.length && cells.some((c) => c)) {
        const last = orders[orders.length - 1];
        for (let i = 0; i < colCount; i++) if (cells[i]) last[i] = last[i] ? `${last[i]} ${cells[i]}` : cells[i];
      }
    }
  }

  const result: ReportOrder[] = [];
  for (const cells of orders) {
    const orderNumber = (cells[0] || '').trim();
    const clientName = (cells[1] || '').trim();
    if (!orderNumber && !clientName) continue;
    const amount = parsePdfAmount(cells[7]);
    const statusLabel = (cells[6] || '').trim();
    const itemsRaw = (cells[5] || '').trim();
    const items: ReportItem[] = itemsRaw ? [{ productName: itemsRaw, quantity: 1, unitPrice: 0, totalPrice: amount }] : [];
    result.push({
      orderNumber: orderNumber || `PDF-${result.length + 1}`,
      clientName: clientName || '—',
      clientPhone: (cells[2] || '').trim().replace(/\s+/g, ''),
      deliveryDate: (cells[3] || '').trim().replace(/\s+/g, ''),
      shippingAddress: (cells[4] || '').trim(),
      deliveryPerson: deliveryPerson,
      paymentMethod: 'espece',
      status: statusLabel,
      statusLabel,
      totalAmount: amount,
      items,
    });
  }

  if (result.length === 0) throw new Error('Aucune commande détectée dans le PDF');

  const totalAmount = result.reduce((s, o) => s + o.totalAmount, 0);
  return {
    format: 'securiter-compte-report',
    version: 1,
    exportedAt: new Date().toISOString(),
    companyName: companyName || 'Import PDF',
    deliveryPerson: deliveryPerson,
    summary: { orderCount: result.length, totalAmount, totalItems: 0 },
    orders: result,
  };
}