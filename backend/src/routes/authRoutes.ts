import { Router, Request, Response } from 'express';
import { signToken } from '../middleware/auth';
import { UserRole } from '../types';

const router = Router();

const DEMO_USERS: Record<string, { password: string; role: UserRole }> = {
  admin: { password: 'admin123', role: 'admin' },
  viewer: { password: 'viewer123', role: 'viewer' },
};

router.post('/login', (req: Request, res: Response) => {
  const { username, password } = req.body as { username?: string; password?: string };
  if (!username || !password) {
    res.status(400).json({ error: 'username and password are required' });
    return;
  }

  const user = DEMO_USERS[username.toLowerCase()];
  if (!user || user.password !== password) {
    res.status(401).json({ error: 'Invalid credentials' });
    return;
  }

  const token = signToken({
    sub: `usr_${username.toLowerCase()}`,
    username: username.toLowerCase(),
    role: user.role,
  });

  res.json({
    token,
    user: {
      username: username.toLowerCase(),
      role: user.role,
    },
  });
});

export default router;
