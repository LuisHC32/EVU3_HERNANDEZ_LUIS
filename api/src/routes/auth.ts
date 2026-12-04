import { Router } from 'express';
import * as auth from '../controllers/authController';
import { requireAuth } from '../middleware/requireAuth';

export const authRouter = Router();

authRouter.post('/register', auth.register);
authRouter.post('/login', auth.login);
authRouter.get('/me', requireAuth, auth.me);
