import { Router } from "express";
import { protect } from "../../middlewares/auth.middleware";
import * as chatController from "./chat.controller";

const router = Router();

router.use(protect);

router.get("/conversations", chatController.getConversations);
router.get("/conversations/:id/messages", chatController.getMessages);
router.put("/conversations/:id/read", chatController.markRead);
router.delete("/conversations/:id", chatController.deleteConversation);

export default router;
