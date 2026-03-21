import { Router } from 'express';
import { protect } from '../../middlewares/auth.middleware';
import { blockUser, unblockUser, getBlockedUsers, submitReport } from './safety.controller';

const router = Router();
router.use(protect);

router.post  ('/block/:userId', blockUser);    // Step 3.4 ✅
router.delete('/block/:userId', unblockUser);  // Step 3.4 ✅
router.get   ('/blocked',       getBlockedUsers); // Step 3.4 ✅
router.post  ('/report',        submitReport); // Step 3.4 ✅

export default router;
