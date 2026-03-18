import { Router } from 'express';
import { protect } from '../../middlewares/auth.middleware';
import {
  setupPhotos,
  setupBasicInfo,
  setupIdentity,
  setupBio,
  setupLookingFor,
  setupLocation,
  getMe,
  editProfile,
  editSettings,
  getProfile,
  addPhotos,
  deletePhoto,
  reorderPhotos,
  setPrimaryPhoto,
  deleteAccount,
} from './user.controller';

const router = Router();

// All user routes require authentication
router.use(protect);

// ── Own profile ───────────────────────────────────────────────────────────────
router.get   ('/me',           getMe);          // Step 1.5 ✅
router.put   ('/me',           editProfile);    // Step 2.1 ✅
router.put   ('/me/settings',  editSettings);   // Step 2.1 ✅
router.delete('/me',           deleteAccount);  // Step 2.3 ✅

// ── Photo management ──────────────────────────────────────────────────────────
router.post  ('/me/photos',                         addPhotos);       // Step 2.2 ✅
router.delete('/me/photos/:cloudinaryId',           deletePhoto);     // Step 2.2 ✅
router.put   ('/me/photos/reorder',                 reorderPhotos);   // Step 2.2 ✅
router.put   ('/me/photos/:cloudinaryId/primary',   setPrimaryPhoto); // Step 2.2 ✅

// ── Other profiles ────────────────────────────────────────────────────────────
router.get('/:id',                                  getProfile);      // Step 2.1 ✅

// ── Setup flow ────────────────────────────────────────────────────────────────
router.post('/setup/photos',      setupPhotos);      // Step 1.3 ✅
router.post('/setup/basic-info',  setupBasicInfo);   // Step 1.4 ✅
router.post('/setup/identity',    setupIdentity);    // Step 1.4 ✅
router.post('/setup/bio',         setupBio);         // Step 1.4 ✅
router.post('/setup/looking-for', setupLookingFor);  // Step 1.4 ✅
router.post('/setup/location',    setupLocation);    // Step 1.5 ✅

export default router;
