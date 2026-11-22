import { Router } from "express";
import { list, markRead, readAll } from "../controllers/notificationController";
import { requireAuth } from "../middleware/auth";

const router = Router();
router.use(requireAuth);
router.get("/", list);
router.post("/read-all", readAll);
router.patch("/:id/read", markRead);

export default router;