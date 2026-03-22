import { Router } from 'express';
import { protect }          from '../../middlewares/auth.middleware';
import { uploadChatMedia }  from '../../middlewares/upload.middleware';
import * as chatController  from './chat.controller';

const router = Router();

router.use(protect);

// /start must come before /:id routes so Express doesn't treat "start" as an id
router.post  ('/conversations/start',        chatController.startConversation);

router.get   ('/conversations',              chatController.getConversations);
router.get   ('/conversations/:id/messages', chatController.getMessages);
router.put   ('/conversations/:id/read',     chatController.markRead);
router.put   ('/conversations/:id/accept',   chatController.acceptRequest);
router.delete('/conversations/:id/decline',  chatController.declineRequest);
router.delete('/conversations/:id',          chatController.deleteConversation);
router.post  ('/conversations/:id/media',    uploadChatMedia, chatController.uploadMedia);

export default router;
