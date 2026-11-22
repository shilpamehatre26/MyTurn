import { Router } from "express";
import {
  callNext, cancel, complete, history, noShow, overview, recall, search, serve, setPriority, skip, studentLiveQueue,
} from "../controllers/queueController";
import { requireAuth, requireRole } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { subscribeQueue, subscribeUser } from "../services/queueEvents";
import { HttpError } from "../utils/httpError";
import { collegeOf } from "../utils/scope";
import { prioritySchema, reasonOptionalSchema, reasonRequiredSchema } from "../validators/queue";
import { verify } from "../controllers/verifyController";
import { verifySchema } from "../validators/verify";

const MAX_STREAMS_PER_USER = 5;
const openStreams = new Map<string, number>();

const router = Router();

// Server-Sent Events. Sends "queue" events whenever the queue of the caller's college changes.
router.get("/stream", requireAuth, (req, res, next) => {
  try {
    const collegeId = collegeOf(req);
    const uid = req.user!.id;
    if ((openStreams.get(uid) ?? 0) >= MAX_STREAMS_PER_USER) {
      throw new HttpError(429, "Too many open live connections. Close other tabs and try again.");
    }
    openStreams.set(uid, (openStreams.get(uid) ?? 0) + 1);

    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });
    res.write("retry: 3000\n\n");
    res.write("event: ready\ndata: {}\n\n");

    const off = subscribeQueue(collegeId, (ev) => {
      res.write(`event: queue\ndata: ${JSON.stringify({ departmentId: ev.departmentId })}\n\n`);
    });
    const offUser = subscribeUser(uid, () => res.write("event: notification\ndata: {}\n\n"));
    const heartbeat = setInterval(() => res.write(": ping\n\n"), 25000);

    res.on("close", () => {
      clearInterval(heartbeat);
      off();
      offUser();
      const left = (openStreams.get(uid) ?? 1) - 1;
      if (left <= 0) openStreams.delete(uid);
      else openStreams.set(uid, left);
    });
  } catch (e) {
    next(e);
  }
});

router.get("/student-live", requireAuth, requireRole("student"), studentLiveQueue);

// Staff queue operations (department-scoped on the server).
router.get("/overview", requireAuth, requireRole("staff", "admin"), overview);
router.get("/search", requireAuth, requireRole("staff"), search);
router.get("/history", requireAuth, requireRole("staff"), history);
router.post("/verify", requireAuth, requireRole("staff"), validate(verifySchema), verify);
router.post("/counter/:id/call-next", requireAuth, requireRole("staff"), callNext);
router.post("/tokens/:id/recall", requireAuth, requireRole("staff"), validate(reasonOptionalSchema), recall);
router.post("/tokens/:id/serve", requireAuth, requireRole("staff"), validate(reasonOptionalSchema), serve);
router.post("/tokens/:id/complete", requireAuth, requireRole("staff"), validate(reasonOptionalSchema), complete);
router.post("/tokens/:id/skip", requireAuth, requireRole("staff"), validate(reasonOptionalSchema), skip);
router.post("/tokens/:id/no-show", requireAuth, requireRole("staff"), validate(reasonOptionalSchema), noShow);
router.post("/tokens/:id/cancel", requireAuth, requireRole("staff"), validate(reasonRequiredSchema), cancel);
router.post("/tokens/:id/priority", requireAuth, requireRole("staff"), validate(prioritySchema), setPriority);

export default router;


