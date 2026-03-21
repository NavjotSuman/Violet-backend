import { Router } from 'express';
import { protect } from '../../middlewares/auth.middleware';
import {
  discover,
  likeUser, unlikeUser,
  getFavorites, addFavorite, removeFavorite,
} from './match.controller';

const router = Router();
router.use(protect);

// ── Discovery ─────────────────────────────────────────────────────────────────
router.get('/discover', discover);                      // Step 3.1 ✅

// ── Likes ─────────────────────────────────────────────────────────────────────
router.post  ('/like/:userId', likeUser);               // Step 3.2 ✅
router.delete('/like/:userId', unlikeUser);             // Step 3.2 ✅

// ── Favorites ─────────────────────────────────────────────────────────────────
router.get   ('/favorites',            getFavorites);   // Step 3.3 ✅
router.post  ('/favorites/:userId',    addFavorite);    // Step 3.3 ✅
router.delete('/favorites/:userId',    removeFavorite); // Step 3.3 ✅

export default router;
