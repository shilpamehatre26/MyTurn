import { Router } from "express";
import { create, list, update } from "../controllers/departmentController";
import { requireAuth, requireRole } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { departmentCreateSchema, departmentUpdateSchema } from "../validators/catalog";

const router = Router();
router.use(requireAuth);
router.get("/", list);
router.post("/", requireRole("admin"), validate(departmentCreateSchema), create);
router.patch("/:id", requireRole("admin"), validate(departmentUpdateSchema), update);

export default router;