import getDb from '@/lib/db';
import { clientIp, logEvent } from '@/lib/security';
import bcrypt from 'bcryptjs';
import { NextRequest, NextResponse } from 'next/server';

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const body = await request.json();
    const ip = clientIp(request);
    const db = await getDb();

    const user = await db.prepare('SELECT * FROM users WHERE id = ?').get(id) as
      | { id: string; username: string; role: string; isActive: number }
      | undefined;
    if (!user) return NextResponse.json({ error: 'Utilisateur non trouvé' }, { status: 404 });

    const updates: string[] = [];
    const values: any[] = [];

    if (typeof body.isActive === 'boolean') {
      updates.push('isActive = ?');
      values.push(body.isActive ? 1 : 0);
    }
    if (body.role && ['admin', 'manager', 'user'].includes(body.role)) {
      updates.push('role = ?');
      values.push(body.role);
    }
    if (typeof body.email === 'string') {
      updates.push('email = ?');
      values.push(body.email);
    }
    if (body.resetPassword === true) {
      const newPwd = body.newPassword && body.newPassword.length >= 6 ? body.newPassword : 'changeme123';
      updates.push('password = ?', 'mustChangePassword = 1');
      values.push(bcrypt.hashSync(newPwd, 10));
    }

    if (updates.length === 0) {
      return NextResponse.json({ error: 'Aucune modification fournie' }, { status: 400 });
    }

    updates.push("updatedAt = datetime('now')");
    values.push(id);
    await db.prepare(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`).run(...values);

    await logEvent({
      userId: id, username: user.username, type: 'account_updated', severity: 'info',
      message: body.resetPassword ? 'Mot de passe réinitialisé' : 'Compte mis à jour', ipAddress: ip,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Update user error:', error);
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const ip = clientIp(request);
    const db = await getDb();

    const user = await db.prepare('SELECT * FROM users WHERE id = ?').get(id) as
      | { id: string; username: string }
      | undefined;
    if (!user) return NextResponse.json({ error: 'Utilisateur non trouvé' }, { status: 404 });

    if (user.id === 'usr_admin') {
      return NextResponse.json({ error: 'Le compte administrateur par défaut ne peut pas être supprimé' }, { status: 403 });
    }

    await db.prepare('DELETE FROM users WHERE id = ?').run(id);
    await logEvent({ userId: id, username: user.username, type: 'account_deleted', severity: 'warning', message: 'Compte supprimé', ipAddress: ip });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Delete user error:', error);
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}