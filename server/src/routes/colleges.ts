import { Router } from "express";
import { create, getMine, listPublic, update } from "../controllers/collegeController";
import { requireAuth, requireRole } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { collegeCreateSchema, collegeUpdateSchema } from "../validators/catalog";

const router = Router();
router.get("/", listPublic);
router.get("/mine", requireAuth, getMine);
router.post("/", requireAuth, requireRole("admin"), validate(collegeCreateSchema), create);
router.patch("/:id", requireAuth, requireRole("admin"), validate(collegeUpdateSchema), update);

export default router;