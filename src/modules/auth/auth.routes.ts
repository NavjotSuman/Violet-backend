import { Router } from 'express';
import { sendOtp, verifyOtp, refresh, logout } from './auth.controller';
import { protect } from '../../middlewares/auth.middleware';

const router = Router();

// Public routes
router.post('/send-otp',    sendOtp);
router.post('/verify-otp',  verifyOtp);
router.post('/refresh',     refresh);

// Protected — must have valid access token to logout
router.post('/logout', protect, logout);

export default router;
