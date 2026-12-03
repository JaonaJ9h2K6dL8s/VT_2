import getDb from '@/lib/db';
import { clientIp, logEvent } from '@/lib/security';
import bcrypt from 'bcryptjs';
import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';

export async function GET() {
  try {
    const db = await getDb();
    const users = await db.prepare(
      'SELECT id, username, role, email, isActive, mustChangePassword, lastLoginAt, createdAt FROM users ORDER BY createdAt ASC'
    ).all();
    return NextResponse.json({ users });
  } catch (error) {
    console.error('List users error:', error);
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const { username, password, role, email } = await request.json();
    const ip = clientIp(request);
    const db = await getDb();

    if (!username || !password) {
      return NextResponse.json({ error: 'Nom d\'utilisateur et mot de passe requis' }, { status: 400 });
    }
    if (password.length < 6) {
      return NextResponse.json({ error: 'Le mot de passe doit contenir au moins 6 caractères' }, { status: 400 });
    }

    const existing = await db.prepare('SELECT id FROM users WHERE username = ?').get(username);
    if (existing) {
      return NextResponse.json({ error: "Ce nom d'utilisateur existe déjà" }, { status: 400 });
    }

    const id = `usr_${uuidv4().replace(/-/g, '')}`;
    const safeRole = ['admin', 'manager', 'user'].includes(role) ? role : 'user';
    await db.prepare(
      'INSERT INTO users (id, username, password, role, email, isActive, mustChangePassword) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(id, username, bcrypt.hashSync(password, 10), safeRole, email || '', 1, 1);

    await logEvent({ userId: id, username, type: 'account_created', severity: 'success', message: `Compte créé (rôle: ${safeRole})`, ipAddress: ip });

    return NextResponse.json({ user: { id, username, role: safeRole } });
  } catch (error) {
    console.error('Create user error:', error);
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 });
  }
}