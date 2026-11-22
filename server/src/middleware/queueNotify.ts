import { NextFunction, Request, Response } from "express";
import { publishQueueChange } from "../services/queueEvents";
import { notifyTurnNear } from "../services/smartNotify";

/**
 * Mount on routers whose write operations can change what students and staff see
 * (tokens, counters, departments, queue actions). After any successful non-GET request,
 * connected clients of the same college are told to refresh and "turn is near" alerts are checked.
 * A controller can set res.locals.skipAnnounce = true when nothing in the queue changed.
 */
export function announceQueueChanges(req: Request, res: Response, next: NextFunction) {
  if (req.method !== "GET") {
    res.on("finish", () => {
      const collegeId = req.user?.collegeId;
      if (res.statusCode >= 400 || !collegeId || res.locals.skipAnnounce) return;
      const dep =
        typeof res.locals.departmentId === "string" ? res.locals.departmentId
        : typeof req.body?.departmentId === "string" ? req.body.departmentId
        : null;
      publishQueueChange({ collegeId, departmentId: dep });
      notifyTurnNear(collegeId, dep).catch((e) => console.error("Smart notification failed:", (e as Error).message));
    });
  }
  next();
}