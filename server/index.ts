import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';

const app = express();
app.set('trust proxy', 1);
const PORT = Number(process.env.PORT ?? 4000);
const DATA_DIR = path.resolve(process.env.DATA_DIR ?? './data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const JWT_SECRET = process.env.JWT_SECRET ?? '';
const DEMO_PASSWORD = process.env.IGRADE_DEMO_PASSWORD ?? '';
const isProduction = process.env.NODE_ENV === 'production';

type Role = 'Teacher' | 'Academic Head' | 'Administrator';
type User = { id: string; name: string; email: string; role: Role; status: 'Active' | 'Inactive'; passwordHash: string };
type PublicUser = Omit<User, 'passwordHash'>;
type AuthRequest = Request & { authUser?: PublicUser };

const demoAccounts: Array<Omit<User, 'id' | 'passwordHash' | 'status'> & { status?: User['status'] }> = [
  { name: 'Rafael De Gracia', email: 'teacher1@msun.ids', role: 'Teacher' },
  { name: 'Mary S. Mendoza', email: 'teacher2@msun.ids', role: 'Teacher' },
  { name: 'Charm Balabat', email: 'teacher3@msun.ids', role: 'Teacher' },
  { name: 'Academic Head 1', email: 'head1@msun.ids', role: 'Academic Head' },
  { name: 'Academic Head 2', email: 'head2@msun.ids', role: 'Academic Head' },
  { name: 'Academic Head 3', email: 'head3@msun.ids', role: 'Academic Head' },
  { name: 'Administrator 1', email: 'admin1@msun.ids', role: 'Administrator' },
  { name: 'Administrator 2', email: 'admin2@msun.ids', role: 'Administrator' },
  { name: 'Administrator 3', email: 'admin3@msun.ids', role: 'Administrator' }
];

function publicUser(user: User): PublicUser {
  const { passwordHash: _passwordHash, ...safe } = user;
  return safe;
}

async function readUsers(): Promise<User[]> {
  try {
    return JSON.parse(await readFile(USERS_FILE, 'utf8')) as User[];
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    if (DEMO_PASSWORD.length < 10) {
      throw new Error('Set IGRADE_DEMO_PASSWORD in your .env file (at least 10 characters) before the first API start.');
    }
    await mkdir(DATA_DIR, { recursive: true });
    const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);
    const users: User[] = demoAccounts.map((account) => ({
      ...account,
      id: randomUUID(),
      status: 'Active',
      passwordHash
    }));
    await writeUsers(users);
    console.log(`Initialized ${users.length} demo accounts in ${USERS_FILE}`);
    return users;
  }
}

async function writeUsers(users: User[]): Promise<void> {
  await mkdir(DATA_DIR, { recursive: true });
  const tempFile = `${USERS_FILE}.tmp`;
  await writeFile(tempFile, JSON.stringify(users, null, 2), { mode: 0o600 });
  await rename(tempFile, USERS_FILE);
}

function issueToken(user: PublicUser): string {
  return jwt.sign({ sub: user.id }, JWT_SECRET, { expiresIn: '8h', issuer: 'igrade-api' });
}

function setAuthCookie(res: Response, token: string): void {
  res.cookie('igrade_session', token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    path: '/',
    maxAge: 8 * 60 * 60 * 1000
  });
}

function readCookie(req: Request, name: string): string | undefined {
  const raw = req.headers.cookie ?? '';
  const item = raw.split(';').map((part) => part.trim()).find((part) => part.startsWith(`${name}=`));
  return item ? decodeURIComponent(item.slice(name.length + 1)) : undefined;
}

async function requireAuth(req: AuthRequest, res: Response, next: NextFunction): Promise<void> {
  const token = readCookie(req, 'igrade_session');
  if (!token) { res.status(401).json({ message: 'Please sign in to continue.' }); return; }
  try {
    const payload = jwt.verify(token, JWT_SECRET, { issuer: 'igrade-api' }) as jwt.JwtPayload;
    const users = await readUsers();
    const user = users.find((entry) => entry.id === payload.sub && entry.status === 'Active');
    if (!user) { res.status(401).json({ message: 'Your session is no longer valid.' }); return; }
    req.authUser = publicUser(user);
    next();
  } catch {
    res.status(401).json({ message: 'Your session has expired. Please sign in again.' });
  }
}

if (!JWT_SECRET || JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET is required and must contain at least 32 characters. Set it in your .env file.');
}

app.disable('x-powered-by');
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: process.env.CORS_ORIGIN?.split(',') ?? 'http://localhost:5173', credentials: true }));
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => res.json({ status: 'ok', service: 'iGrade Express API' }));
app.get('/api', (_req, res) => res.json({ name: 'iGrade API', auth: ['/api/auth/login', '/api/auth/me', '/api/auth/logout'] }));

app.post('/api/auth/login', rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: 'draft-7', legacyHeaders: false }), async (req, res) => {
  try {
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');
    if (!email || !password) { res.status(400).json({ message: 'Email and password are required.' }); return; }
    const users = await readUsers();
    const user = users.find((entry) => entry.email.toLowerCase() === email);
    const valid = user && user.status === 'Active' && await bcrypt.compare(password, user.passwordHash);
    if (!valid || !user) { res.status(401).json({ message: 'Invalid email or password, or inactive account.' }); return; }
    setAuthCookie(res, issueToken(publicUser(user)));
    res.json({ message: 'Signed in successfully.', user: publicUser(user) });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: error instanceof Error ? error.message : 'Unable to sign in.' });
  }
});

app.get('/api/auth/me', requireAuth, (req: AuthRequest, res) => res.json({ user: req.authUser }));
app.post('/api/auth/logout', (_req, res) => {
  res.clearCookie('igrade_session', { httpOnly: true, secure: isProduction, sameSite: 'lax', path: '/' });
  res.json({ message: 'Signed out.' });
});

app.get('/api/users', requireAuth, async (req: AuthRequest, res) => {
  if (req.authUser?.role !== 'Administrator') { res.status(403).json({ message: 'Administrator access required.' }); return; }
  const users = await readUsers();
  res.json({ users: users.map(publicUser) });
});

// Local development: start the Express server normally.
// Vercel: export the Express app as a serverless function.
if (!process.env.VERCEL) {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`iGrade Express API listening on http://localhost:${PORT}`);
  });
}

export default app;