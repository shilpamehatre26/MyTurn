import { Router } from "express";
import { book, cancel, get, mine, receipt } from "../controllers/tokenController";
import { requireAuth, requireRole } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { bookSchema, cancelSchema } from "../validators/tokens";

const router = Router();
router.use(requireAuth);
router.get("/mine", requireRole("student"), mine);
router.post("/", requireRole("student"), validate(bookSchema), book);
router.get("/:id", get);
router.get("/:id/receipt", requireRole("student"), receipt);
router.post("/:id/cancel", requireRole("student"), validate(cancelSchema), cancel);

export default router;