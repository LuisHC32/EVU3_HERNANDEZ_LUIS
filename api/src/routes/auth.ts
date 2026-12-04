import { Router } from 'express';
import * as auth from '../controllers/authController';
import { requireAuth } from '../middleware/requireAuth';

export const authRouter = Router();

authRouter.post('/register', auth.register);
authRouter.post('/login', auth.login);
authRouter.post('/forgot', auth.forgot);
authRouter.post('/reset', auth.resetPassword);
authRouter.get('/me', requireAuth, auth.me);
