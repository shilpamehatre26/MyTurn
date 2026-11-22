import { Router } from "express";
import { create, list, remove, rename, setStatus } from "../controllers/counterController";
import { requireAuth, requireRole } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { counterCreateSchema, counterStatusSchema, counterUpdateSchema } from "../validators/catalog";

const router = Router();
router.use(requireAuth);
router.get("/", list);
router.post("/", requireRole("admin"), validate(counterCreateSchema), create);
router.patch("/:id", requireRole("admin"), validate(counterUpdateSchema), rename);
router.patch("/:id/status", requireRole("admin", "staff"), validate(counterStatusSchema), setStatus);
router.delete("/:id", requireRole("admin"), remove);

export default router;