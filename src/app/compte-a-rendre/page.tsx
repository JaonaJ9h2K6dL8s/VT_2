'use client';

import AppShell from '@/components/AppShell';
import { Delete as DeleteIcon, Refresh as RefreshIcon, CheckCircle as CheckIcon, Undo as UndoIcon } from '@mui/icons-material';
import {
  Alert, Box, Button, Card, CardContent, Chip, CircularProgress, Dialog,
  DialogActions, DialogContent, DialogTitle, FormControl, IconButton, InputLabel,
  MenuItem, Select, Stack, TextField, Typography,
} from '@mui/material';
import { useSnackbar } from 'notistack';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { useCallback, useEffect, useMemo, useState } from 'react';

interface ReportOrder {
  orderNumber: string; clientName: string; deliveryPerson?: string;
  paymentMethod?: string; totalAmount: number;
}
interface Report {
  companyName?: string; period?: { from?: string; to?: string }; deliveryPerson?: string;
  orders: ReportOrder[];
}
interface ImportRow {
  id: string; filename: string; companyName: string; periodFrom: string; periodTo: string;
  orderCount: number; totalAmount: number; createdAt: string;
}
interface CashReport {
  id: string; importId: string; deliveryPerson: string; companyName?: string; expectedCash: number;
  declaredCash: number; difference: number; explanation: string; status: string; createdAt: string;
  adjustments?: string;
}
interface Validation {
  id: string; orderNumber: string; clientName: string; amount: number;
}

const money = (n: number) => `${(n || 0).toLocaleString('fr-FR')} Ar`;
const pdfMoney = (n: number) => `${(n || 0).toLocaleString('fr-FR').replace(/[\u202f\u00a0]/g, ' ')} Ar`;
const pdfDate = () => new Date().toISOString().slice(0, 10);
const personOf = (o: ReportOrder, r: Report) => o.deliveryPerson || r.deliveryPerson || '—';

export default function CompteARendrePage() {
  const { enqueueSnackbar } = useSnackbar();

  const [imports, setImports] = useState<ImportRow[]>([]);
  const [loadingImports, setLoadingImports] = useState(true);
  const [importId, setImportId] = useState('');
  const [report, setReport] = useState<Report | null>(null);
  const [loadingReport, setLoadingReport] = useState(false);

  const [person, setPerson] = useState('');
  const [validations, setValidations] = useState<Validation[]>([]);
  const [loadingVal, setLoadingVal] = useState(false);
  const [busyOrder, setBusyOrder] = useState<string | null>(null);

  const [explanation, setExplanation] = useState('');
  const [declaredInput, setDeclaredInput] = useState('');
  const [adjustments, setAdjustments] = useState<Record<string, { amount: string; explanation: string }>>({});
  const [cancelled, setCancelled] = useState<Record<string, { reason: string }>>({});
  const [saving, setSaving] = useState(false);

  const [rows, setRows] = useState<CashReport[]>([]);
  const [loadingRows, setLoadingRows] = useState(true);
  const [deleting, setDeleting] = useState<CashReport | null>(null);

  const loadImports = useCallback(async () => {
    setLoadingImports(true);
    try {
      const res = await fetch('/api/import');
      if (res.ok) setImports((await res.json()).imports);
    } finally { setLoadingImports(false); }
  }, []);

  const loadRows = useCallback(async () => {
    setLoadingRows(true);
    try {
      const res = await fetch('/api/compte');
      if (res.ok) setRows((await res.json()).reports);
    } finally { setLoadingRows(false); }
  }, []);

  const loadValidations = useCallback(async (impId: string, who: string) => {
    if (!impId || !who) { setValidations([]); return; }
    setLoadingVal(true);
    try {
      const res = await fetch(`/api/compte/valider?importId=${encodeURIComponent(impId)}&deliveryPerson=${encodeURIComponent(who)}`);
      if (res.ok) setValidations((await res.json()).validations);
    } finally { setLoadingVal(false); }
  }, []);

  useEffect(() => { loadImports(); loadRows(); }, [loadImports, loadRows]);

  useEffect(() => {
    if (!importId) { setReport(null); setPerson(''); return; }
    setLoadingReport(true);
    setPerson('');
    fetch(`/api/import/${importId}`)
      .then((r) => r.json())
      .then((d) => setReport(d.report || null))
      .catch(() => setReport(null))
      .finally(() => setLoadingReport(false));
  }, [importId]);

  useEffect(() => { loadValidations(importId, person); setExplanation(''); setDeclaredInput(''); setAdjustments({}); setCancelled({}); }, [importId, person, loadValidations]);

  const persons = useMemo(() => {
    if (!report) return [];
    return Array.from(new Set(report.orders.map((o) => personOf(o, report)).filter((p) => p && p !== '—')));
  }, [report]);

  const cashOrders = useMemo(() => {
    if (!report || !person) return [];
    return report.orders.filter((o) => personOf(o, report) === person && (o.paymentMethod || '') === 'espece');
  }, [report, person]);

  const validatedMap = useMemo(() => {
    const m = new Map<string, Validation>();
    validations.forEach((v) => m.set(v.orderNumber, v));
    return m;
  }, [validations]);

  const effectiveAmount = (o: ReportOrder) => {
    if (cancelled[o.orderNumber]) return 0;
    const adj = adjustments[o.orderNumber];
    if (adj && adj.amount.trim() !== '' && !Number.isNaN(Number(adj.amount))) return Number(adj.amount) || 0;
    return Number(o.totalAmount) || 0;
  };

  const expectedCash = cashOrders.reduce((s, o) => s + (Number(o.totalAmount) || 0), 0);
  const totalCashOrders = cashOrders.reduce((s, o) => s + effectiveAmount(o), 0);
  const receivedCash = cashOrders
    .filter((o) => validatedMap.has(o.orderNumber))
    .reduce((s, o) => s + effectiveAmount(o), 0);
  const declaredCash = declaredInput.trim() === '' ? 0 : Number(declaredInput) || 0;
  const difference = declaredCash - totalCashOrders;
  const balanced = Math.abs(difference) < 1 && totalCashOrders > 0;

  const setOrderAmount = (orderNumber: string, amount: string) => {
    setAdjustments((prev) => ({ ...prev, [orderNumber]: { amount, explanation: prev[orderNumber]?.explanation || '' } }));
  };
  const setOrderExplanation = (orderNumber: string, expl: string) => {
    setAdjustments((prev) => ({ ...prev, [orderNumber]: { amount: prev[orderNumber]?.amount || '', explanation: expl } }));
  };
  const isModified = (o: ReportOrder) => {
    if (cancelled[o.orderNumber]) return true;
    const adj = adjustments[o.orderNumber];
    return Boolean(adj && adj.amount.trim() !== '' && (Number(adj.amount) || 0) !== (Number(o.totalAmount) || 0));
  };
  const toggleCancel = (orderNumber: string) => {
    setCancelled((prev) => {
      if (prev[orderNumber]) { const n = { ...prev }; delete n[orderNumber]; return n; }
      return { ...prev, [orderNumber]: { reason: '' } };
    });
  };
  const setCancelReason = (orderNumber: string, reason: string) => {
    setCancelled((prev) => ({ ...prev, [orderNumber]: { reason } }));
  };

  const toggleValidation = async (o: ReportOrder, paid: boolean) => {
    setBusyOrder(o.orderNumber);
    try {
      const res = await fetch('/api/compte/valider', {
        method: paid ? 'DELETE' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          importId, deliveryPerson: person, orderNumber: o.orderNumber,
          clientName: o.clientName, amount: o.totalAmount,
        }),
      });
      if (!res.ok) { enqueueSnackbar('Erreur', { variant: 'error' }); return; }
      await loadValidations(importId, person);
      enqueueSnackbar(paid ? 'Commande annulée' : 'Espèces reçues', { variant: 'success' });
    } finally { setBusyOrder(null); }
  };

  const submit = async () => {
    if (!person || cashOrders.length === 0) {
      enqueueSnackbar('Sélectionnez un livreur', { variant: 'warning' });
      return;
    }
    if (declaredInput.trim() === '') {
      enqueueSnackbar('Saisissez le montant des espèces reçues', { variant: 'warning' });
      return;
    }
    if (!balanced && !explanation.trim()) {
      enqueueSnackbar('Une explication est requise en cas d\'écart', { variant: 'warning' });
      return;
    }
    const cancelledList = cashOrders
      .filter((o) => cancelled[o.orderNumber])
      .map((o) => ({ orderNumber: o.orderNumber, amount: 0, explanation: (cancelled[o.orderNumber]?.reason || '').trim(), cancelled: true }));
    for (const c of cancelledList) {
      if (!c.explanation) {
        enqueueSnackbar(`Une raison est requise pour annuler ${c.orderNumber}`, { variant: 'warning' });
        return;
      }
    }
    const adjList = cashOrders
      .filter((o) => isModified(o) && !cancelled[o.orderNumber])
      .map((o) => ({ orderNumber: o.orderNumber, amount: effectiveAmount(o), explanation: (adjustments[o.orderNumber]?.explanation || '').trim() }));
    for (const a of adjList) {
      if (!a.explanation) {
        enqueueSnackbar(`Une explication est requise pour la modification de ${a.orderNumber}`, { variant: 'warning' });
        return;
      }
    }
    const allAdjustments = [...adjList, ...cancelledList];
    setSaving(true);
    try {
      const res = await fetch('/api/compte', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ importId, deliveryPerson: person, declaredCash, explanation, adjustments: allAdjustments, companyName: report?.companyName || '' }),
      });
      const data = await res.json();
      if (!res.ok) { enqueueSnackbar(data.error || 'Erreur', { variant: 'error' }); return; }
      enqueueSnackbar(data.status === 'balanced' ? 'Compte équilibré enregistré' : 'Écart enregistré avec explication', { variant: 'success' });
      setExplanation('');
      setAdjustments({});
      setCancelled({});
      loadRows();
    } finally { setSaving(false); }
  };

  const removeRow = async (id: string) => {
    try {
      const res = await fetch(`/api/compte/${id}`, { method: 'DELETE' });
      if (res.ok) { enqueueSnackbar('Supprimé', { variant: 'success' }); setDeleting(null); loadRows(); }
    } catch { enqueueSnackbar('Erreur suppression', { variant: 'error' }); }
  };

  const downloadPdf = (opts: {
    filename: string;
    person: string;
    meta: string[];
    rows?: { orderNumber: string; clientName: string; initial: number; amount: number; status: string }[];
    adjustments?: { orderNumber: string; amount: number; explanation: string }[];
    summary: { expected: number; total: number; declared: number; difference: number; explanation?: string };
  }) => {
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();
    let y = 16;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text(`Compte à rendre — ${opts.person}`, 14, y);
    y += 7;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(90);
    for (const line of opts.meta) { doc.text(line, 14, y); y += 5; }
    y += 3;
    doc.setTextColor(0);

    if (opts.rows && opts.rows.length) {
      autoTable(doc, {
        startY: y,
        head: [['N°', 'Client', 'Montant initial', 'Montant modifié', 'Statut']],
        body: opts.rows.map((r) => [r.orderNumber, r.clientName, pdfMoney(r.initial), pdfMoney(r.amount), r.status]),
        styles: { fontSize: 8, cellPadding: 1.2, lineColor: [220, 220, 230], lineWidth: 0.1 },
        headStyles: { fillColor: [240, 240, 247], textColor: 20, fontStyle: 'bold' },
        columnStyles: { 2: { halign: 'right' }, 3: { halign: 'right' } },
        margin: { left: 14, right: 14 },
      });
      y = (doc as any).lastAutoTable.finalY + 8;
    }

    if (opts.adjustments && opts.adjustments.length) {
      if (y + 20 > pageH) { doc.addPage(); y = 16; }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.text('Modifications de montants', 14, y);
      y += 6;
      autoTable(doc, {
        startY: y,
        head: [['Commande', 'Montant modifié', 'Explication']],
        body: opts.adjustments.map((a) => [a.orderNumber, pdfMoney(a.amount), a.explanation || '—']),
        styles: { fontSize: 8, cellPadding: 1.2, lineColor: [220, 220, 230], lineWidth: 0.1 },
        headStyles: { fillColor: [240, 240, 247], textColor: 20, fontStyle: 'bold' },
        columnStyles: { 1: { halign: 'right' } },
        margin: { left: 14, right: 14 },
      });
      y = (doc as any).lastAutoTable.finalY + 8;
    }

    const drawSummary = () => {
      const boxH = 48;
      doc.setDrawColor(220, 220, 230);
      doc.setFillColor(250, 250, 254);
      doc.roundedRect(14, y, pageW - 28, boxH, 2, 2, 'FD');
      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      let sy = y + 8;
      doc.text(`Espèces attendues : ${pdfMoney(opts.summary.expected)}`, 18, sy);
      doc.text(`Total commandes en espèces : ${pdfMoney(opts.summary.total)}`, 18, sy + 6);
      doc.text(`Espèces reçues (déclaré) : ${pdfMoney(opts.summary.declared)}`, 18, sy + 12);
      doc.setFont('helvetica', 'bold');
      doc.text(`Écart : ${pdfMoney(opts.summary.difference)}`, 18, sy + 18);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      const expl = (opts.summary.explanation || '').trim();
      const lines = doc.splitTextToSize(`Explication : ${expl || '—'}`, pageW - 36);
      doc.text(lines, 18, sy + 25);
      y += boxH + 10;
    };

    if (y + 45 > pageH) { doc.addPage(); y = 16; }
    drawSummary();

    if (y + 45 > pageH) { doc.addPage(); y = 16; }
    const sigY = Math.min(y + 32, pageH - 28);
    doc.setDrawColor(0);
    doc.line(20, sigY, 90, sigY);
    doc.line(pageW - 90, sigY, pageW - 20, sigY);
    doc.setFontSize(9);
    doc.text("Signature du livreur (reçoit l'argent)", 55, sigY + 6, { align: 'center' });
    doc.text("Signature du propriétaire de l'entreprise", pageW - 55, sigY + 6, { align: 'center' });

    doc.save(opts.filename);
  };

  const exportPersonPdf = () => {
    if (!person) return;
    downloadPdf({
      filename: `compte-a-rendre-${person}-${pdfDate()}.pdf`.replace(/\s+/g, '_'),
      person,
      meta: [
        `Entreprise : ${report?.companyName || '—'}`,
        `Période : ${report?.period?.from || '?'} → ${report?.period?.to || '?'}`,
        `Date d'export : ${new Date().toLocaleString('fr-FR')}`,
      ],
      rows: cashOrders.map((o) => ({
        orderNumber: o.orderNumber,
        clientName: o.clientName,
        initial: Number(o.totalAmount) || 0,
        amount: effectiveAmount(o),
        status: cancelled[o.orderNumber] ? 'Annulée' : validatedMap.has(o.orderNumber) ? 'Payé' : 'À recevoir',
      })),
      adjustments: [
        ...cashOrders.filter((o) => isModified(o) && !cancelled[o.orderNumber]).map((o) => ({ orderNumber: o.orderNumber, amount: effectiveAmount(o), explanation: (adjustments[o.orderNumber]?.explanation || '').trim() })),
        ...cashOrders.filter((o) => cancelled[o.orderNumber]).map((o) => ({ orderNumber: o.orderNumber, amount: 0, explanation: `Annulée : ${(cancelled[o.orderNumber]?.reason || '').trim()}` })),
      ],
      summary: { expected: expectedCash, total: totalCashOrders, declared: declaredCash, difference, explanation: explanation.trim() || undefined },
    });
    enqueueSnackbar('PDF téléchargé', { variant: 'success' });
  };

  const exportRowPdf = async (r: CashReport) => {
    let rows: { orderNumber: string; clientName: string; initial: number; amount: number; status: string }[] | undefined;
    let adjustments: { orderNumber: string; amount: number; explanation: string }[] = [];
    try { adjustments = Array.isArray(JSON.parse(r.adjustments || '[]')) ? JSON.parse(r.adjustments || '[]') : []; } catch { adjustments = []; }
    const adjMap = new Map(adjustments.map((a) => [a.orderNumber, a.amount]));
    const cancelledSet = new Set(adjustments.filter((a: any) => a.cancelled).map((a) => a.orderNumber));
    let meta: string[] = [
      `Entreprise : ${r.companyName || '—'}`,
      `Date : ${new Date(r.createdAt).toLocaleString('fr-FR')}`,
      `Statut : ${r.status === 'balanced' ? 'Équilibré' : 'Écart'}`,
    ];
    if (r.importId) {
      try {
        const res = await fetch(`/api/import/${r.importId}`);
        if (res.ok) {
          const d = await res.json();
          const rep: Report | null = d.report || null;
          if (rep) {
            const list = rep.orders
              .filter((o) => personOf(o, rep) === r.deliveryPerson && (o.paymentMethod || '') === 'espece')
              .map((o) => ({
                orderNumber: o.orderNumber,
                clientName: o.clientName,
                initial: Number(o.totalAmount) || 0,
                amount: adjMap.has(o.orderNumber) ? adjMap.get(o.orderNumber)! : o.totalAmount,
                status: cancelledSet.has(o.orderNumber) ? 'Annulée' : 'Payé',
              }));
            rows = list.length ? list : undefined;
            meta = [
              `Entreprise : ${rep.companyName || '—'}`,
              `Période : ${rep.period?.from || '?'} → ${rep.period?.to || '?'}`,
              `Date : ${new Date(r.createdAt).toLocaleString('fr-FR')}`,
              `Statut : ${r.status === 'balanced' ? 'Équilibré' : 'Écart'}`,
            ];
          }
        }
      } catch { /* ignore, fallback sans commandes */ }
    }
    downloadPdf({
      filename: `compte-a-rendre-${r.deliveryPerson}-${new Date(r.createdAt).toISOString().slice(0, 10)}.pdf`.replace(/\s+/g, '_'),
      person: r.deliveryPerson,
      meta,
      rows,
      adjustments,
      summary: {
        expected: r.expectedCash,
        total: r.declaredCash - r.difference,
        declared: r.declaredCash,
        difference: r.difference,
        explanation: r.explanation || undefined,
      },
    });
    enqueueSnackbar('PDF téléchargé', { variant: 'success' });
  };

  return (
    <AppShell>
      <Stack spacing={3} className="animate-in">
        <Box>
          <Typography variant="h5" fontWeight={800}>Compte à rendre</Typography>
          <Typography variant="body2" color="text.secondary">
            Validez chaque commande en espèces payée pour comptabiliser l&apos;argent reçu, puis comparez avec le rapport.
          </Typography>
        </Box>

        <Card>
          <CardContent>
            <Stack spacing={2.5}>
              <FormControl fullWidth size="small">
                <InputLabel>Rapport importé</InputLabel>
                <Select value={importId} label="Rapport importé" onChange={(e) => setImportId(e.target.value)}>
                  {imports.length === 0 && <MenuItem value="">Aucun rapport importé</MenuItem>}
                  {imports.map((i) => (
                    <MenuItem key={i.id} value={i.id}>
                      {i.filename} · {i.companyName || '—'} · {i.orderCount} cmd
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>

              {loadingReport || loadingVal ? (
                <Box sx={{ display: 'grid', placeItems: 'center', py: 3 }}><CircularProgress /></Box>
              ) : report && (
                <>
                  <FormControl fullWidth size="small">
                    <InputLabel>Livreur</InputLabel>
                    <Select value={person} label="Livreur" onChange={(e) => setPerson(e.target.value)}>
                      {persons.length === 0 && <MenuItem value="">Aucun livreur</MenuItem>}
                      {persons.map((p) => <MenuItem key={p} value={p}>{p}</MenuItem>)}
                    </Select>
                  </FormControl>

                  {report?.companyName && (
                    <Typography sx={{ fontSize: '.8rem' }} color="text.secondary">
                      Entreprise : <b>{report.companyName}</b>
                    </Typography>
                  )}

                  <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' }, gap: 2 }}>
                    <Box sx={{ p: 2, borderRadius: 3, bgcolor: 'var(--workspace-soft)' }}>
                      <Typography sx={{ fontSize: '.66rem', textTransform: 'uppercase', color: 'text.secondary', fontWeight: 700 }}>Espèces attendues</Typography>
                      <Typography sx={{ fontSize: '1.1rem', fontWeight: 800, mt: 0.5 }}>{money(expectedCash)}</Typography>
                    </Box>
                    <Box sx={{ p: 2, borderRadius: 3, bgcolor: 'var(--workspace-soft)' }}>
                      <Typography sx={{ fontSize: '.66rem', textTransform: 'uppercase', color: 'text.secondary', fontWeight: 700 }}>Total commandes en espèces</Typography>
                      <Typography sx={{ fontSize: '1.1rem', fontWeight: 800, mt: 0.5, color: totalCashOrders !== expectedCash ? 'warning.main' : 'text.primary' }}>{money(totalCashOrders)}</Typography>
                    </Box>
                    <Box sx={{ p: 2, borderRadius: 3, bgcolor: 'var(--workspace-soft)' }}>
                      <Typography sx={{ fontSize: '.66rem', textTransform: 'uppercase', color: 'text.secondary', fontWeight: 700 }}>Espèces reçues (déclaré)</Typography>
                      <Typography sx={{ fontSize: '1.1rem', fontWeight: 800, mt: 0.5, color: 'success.main' }}>{money(declaredCash)}</Typography>
                    </Box>
                    <Box sx={{ p: 2, borderRadius: 3, bgcolor: balanced ? 'var(--workspace-soft)' : '#FDEBE8' }}>
                      <Typography sx={{ fontSize: '.66rem', textTransform: 'uppercase', color: 'text.secondary', fontWeight: 700 }}>Écart</Typography>
                      <Typography sx={{ fontSize: '1.1rem', fontWeight: 800, mt: 0.5, color: balanced ? 'success.main' : 'error.main' }}>{money(difference)}</Typography>
                    </Box>
                  </Box>

                  <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'flex-end' }}>
                    <TextField
                      label="Espèces reçues chez les clients (compteur)"
                      type="number"
                      size="small"
                      fullWidth
                      sx={{ maxWidth: 360 }}
                      value={declaredInput}
                      onChange={(e) => setDeclaredInput(e.target.value)}
                      helperText={`Validé par commandes : ${money(receivedCash)}`}
                    />
                    <Button variant="outlined" onClick={exportPersonPdf} disabled={!person}>
                      Exporter le compte en PDF
                    </Button>
                  </Box>

                    <Box>
                      <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1 }}>
                        Commandes en espèces ({validatedMap.size}/{cashOrders.length} validées)
                      </Typography>
                      {cashOrders.length === 0 ? (
                        <Alert severity="info">Aucune commande en espèces pour ce livreur.</Alert>
                      ) : (
                        <Stack spacing={1}>
                          {cashOrders.map((o) => {
                            const paid = validatedMap.has(o.orderNumber);
                            const isCancelled = Boolean(cancelled[o.orderNumber]);
                            const modified = isModified(o);
                            const adj = adjustments[o.orderNumber];
                            return (
                              <Box key={o.orderNumber} sx={{ p: 1.5, borderRadius: 3, bgcolor: isCancelled ? '#FDEBE8' : paid ? 'var(--workspace-soft)' : 'transparent', border: isCancelled || paid ? 'none' : 1, borderColor: 'divider' }}>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
                                  <Box sx={{ flex: 1, minWidth: 0 }}>
                                    <Typography sx={{ fontSize: '.82rem', fontWeight: 600 }}>{o.orderNumber} · {o.clientName}</Typography>
                                    <Typography sx={{ fontSize: '.72rem', color: 'text.secondary' }}>
                                      Montant initial : {money(o.totalAmount)}
                                      {modified ? (isCancelled ? ' · Annulée' : ` → Modifié : ${money(effectiveAmount(o))}`) : ''}
                                    </Typography>
                                  </Box>
                                  <TextField
                                    size="small"
                                    label="Total"
                                    type="number"
                                    value={adj?.amount ?? String(o.totalAmount)}
                                    onChange={(e) => setOrderAmount(o.orderNumber, e.target.value)}
                                    disabled={isCancelled}
                                    sx={{ width: 130 }}
                                  />
                                  {isCancelled
                                    ? <Chip size="small" color="error" label="Annulée" />
                                    : paid
                                      ? <Chip size="small" color="success" label="Payé" />
                                      : <Chip size="small" variant="outlined" label="À recevoir" />}
                                  <Button
                                    size="small"
                                    variant={paid ? 'outlined' : 'contained'}
                                    color={paid ? 'inherit' : 'success'}
                                    disabled={busyOrder === o.orderNumber || isCancelled}
                                    startIcon={paid ? <UndoIcon /> : <CheckIcon />}
                                    onClick={() => toggleValidation(o, paid)}
                                  >
                                    {paid ? 'Annuler' : 'Valider'}
                                  </Button>
                                  <Button
                                    size="small"
                                    variant="outlined"
                                    color="error"
                                    onClick={() => toggleCancel(o.orderNumber)}
                                  >
                                    {isCancelled ? 'Rétablir' : 'Annuler commande'}
                                  </Button>
                                </Box>
                                {isCancelled && (
                                  <TextField
                                    size="small"
                                    fullWidth
                                    sx={{ mt: 1 }}
                                    label={`Raison de l'annulation (${o.orderNumber})`}
                                    value={cancelled[o.orderNumber]?.reason || ''}
                                    onChange={(e) => setCancelReason(o.orderNumber, e.target.value)}
                                    error={!(cancelled[o.orderNumber]?.reason || '').trim()}
                                    helperText={!(cancelled[o.orderNumber]?.reason || '').trim() ? 'Raison obligatoire' : ''}
                                  />
                                )}
                                {modified && !isCancelled && (
                                  <TextField
                                    size="small"
                                    fullWidth
                                    sx={{ mt: 1 }}
                                    label={`Explication de la modification (${o.orderNumber})`}
                                    value={adj?.explanation || ''}
                                    onChange={(e) => setOrderExplanation(o.orderNumber, e.target.value)}
                                    error={!(adj?.explanation || '').trim()}
                                    helperText={!(adj?.explanation || '').trim() ? 'Explication obligatoire' : ''}
                                  />
                                )}
                              </Box>
                            );
                          })}
                        </Stack>
                      )}
                    </Box>

                    {!balanced && declaredInput.trim() !== '' && cashOrders.length > 0 && (
                      <Alert severity="warning">
                        Écart de {money(Math.abs(difference))} {difference > 0 ? '(trop perçu)' : '(manquant)'}. Une explication est obligatoire.
                      </Alert>
                    )}

                    {!balanced && declaredInput.trim() !== '' && cashOrders.length > 0 && (
                      <TextField
                        label="Explication de l'écart" multiline minRows={3} fullWidth
                        value={explanation} onChange={(e) => setExplanation(e.target.value)} required
                      />
                    )}

                    <Box>
                      <Button variant="contained" disabled={saving} onClick={submit}>
                        {saving ? 'Enregistrement...' : 'Enregistrer le compte'}
                      </Button>
                    </Box>
                </>
              )}
            </Stack>
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
              <Typography variant="h6" fontWeight={750}>Historique des comptes</Typography>
              <IconButton onClick={loadRows} disabled={loadingRows}><RefreshIcon /></IconButton>
            </Box>
            {loadingRows ? (
              <Box sx={{ display: 'grid', placeItems: 'center', py: 4 }}><CircularProgress /></Box>
            ) : rows.length === 0 ? (
              <Alert severity="info">Aucun compte à rendre enregistré.</Alert>
            ) : (
              <Stack spacing={1}>
                {rows.map((r) => (
                  <Box key={r.id} sx={{ display: 'flex', alignItems: 'center', gap: 2, p: 1.5, borderRadius: 3, bgcolor: 'var(--workspace-soft)' }}>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography sx={{ fontSize: '.82rem', fontWeight: 600 }}>
                        {r.deliveryPerson} · {new Date(r.createdAt).toLocaleString('fr-FR')} · {r.status === 'balanced' ? 'Équilibré' : 'Écart'}
                      </Typography>
                      <Typography sx={{ fontSize: '.7rem', color: 'text.secondary' }}>
                        Entreprise : {r.companyName || '—'}
                      </Typography>
                      <Typography sx={{ fontSize: '.7rem', color: 'text.secondary' }}>
                        Attendu {money(r.expectedCash)} · Reçu {money(r.declaredCash)} · Écart {money(r.difference)}
                        {r.explanation ? ` · « ${r.explanation} »` : ''}
                      </Typography>
                    </Box>
                    <Chip size="small" color={r.status === 'balanced' ? 'success' : 'warning'} label={r.status === 'balanced' ? 'OK' : 'Écart'} />
                    <Button size="small" variant="outlined" onClick={() => exportRowPdf(r)}>PDF</Button>
                    <IconButton size="small" color="error" onClick={() => setDeleting(r)}><DeleteIcon fontSize="small" /></IconButton>
                  </Box>
                ))}
              </Stack>
            )}
          </CardContent>
        </Card>
      </Stack>

      <Dialog open={Boolean(deleting)} onClose={() => setDeleting(null)} fullWidth maxWidth="xs">
        <DialogTitle>Supprimer ce compte ?</DialogTitle>
        <DialogContent><Alert severity="warning">Cette action est définitive.</Alert></DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleting(null)}>Annuler</Button>
          <Button color="error" variant="contained" onClick={() => deleting && removeRow(deleting.id)}>Supprimer</Button>
        </DialogActions>
      </Dialog>
    </AppShell>
  );
}