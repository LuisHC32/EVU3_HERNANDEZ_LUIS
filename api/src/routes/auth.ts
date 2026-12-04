import { Router } from 'express';
import * as auth from '../controllers/authController';
import { forgotRateLimiter, loginRateLimiter } from '../middleware/rateLimit';
import { requireAuth } from '../middleware/requireAuth';

export const authRouter = Router();

authRouter.post('/register', auth.register);
authRouter.post('/login', loginRateLimiter, auth.login);
authRouter.post('/forgot', forgotRateLimiter, auth.forgot);
authRouter.post('/reset', auth.resetPassword);
authRouter.get('/me', requireAuth, auth.me);
