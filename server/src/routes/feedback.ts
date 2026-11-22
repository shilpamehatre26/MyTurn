import { Router } from "express";
import { create, forToken } from "../controllers/feedbackController";
import { requireAuth, requireRole } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { feedbackSchema } from "../validators/feedback";

const router = Router();
router.use(requireAuth, requireRole("student"));
router.post("/", validate(feedbackSchema), create);
router.get("/token/:tokenId", forToken);

export default router;