import { analytics, dailyReport, feedbackList, monthlyReport } from "../controllers/analyticsController";
import { Router } from "express";
import { dashboard } from "../controllers/adminDashboardController";
import { listAuditLogs } from "../controllers/adminAuditController";
import { adminCancelToken, listAdminTokens } from "../controllers/adminTokenController";
import { assign, createStaff, listStaff, updateStaffStatus } from "../controllers/staffAdminController";
import { listStudents, updateStudentStatus } from "../controllers/studentAdminController";
import { requireAuth, requireRole } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { staffAssignmentSchema, staffCreateSchema } from "../validators/catalog";

const router = Router();
router.use(requireAuth, requireRole("admin"));
router.get("/analytics", analytics);
router.get("/reports/daily", dailyReport);
router.get("/reports/monthly", monthlyReport);
router.get("/feedback", feedbackList);
router.get("/dashboard", dashboard);
router.get("/audit-logs", listAuditLogs);
router.get("/tokens", listAdminTokens);
router.patch("/tokens/:tokenId/cancel", adminCancelToken);
router.get("/staff", listStaff);
router.post("/staff", validate(staffCreateSchema), createStaff);
router.patch("/staff/:userId/status", updateStaffStatus);
router.get("/students", listStudents);
router.patch("/students/:userId/status", updateStudentStatus);
router.patch("/staff/:userId/assignment", validate(staffAssignmentSchema), assign);

export default router;






