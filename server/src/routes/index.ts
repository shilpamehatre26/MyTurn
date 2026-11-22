import feedback from "./feedback";
import { Router } from "express";
import { announceQueueChanges } from "../middleware/queueNotify";
import admin from "./admin";
import auth from "./auth";
import colleges from "./colleges";
import counters from "./counters";
import departments from "./departments";
import notifications from "./notifications";
import queue from "./queue";
import tokens from "./tokens";

const router = Router();
router.use("/auth", auth);
router.use("/colleges", colleges);
router.use("/departments", announceQueueChanges, departments);
router.use("/counters", announceQueueChanges, counters);
router.use("/tokens", announceQueueChanges, tokens);
router.use("/queue", announceQueueChanges, queue);
router.use("/notifications", notifications);
router.use("/feedback", feedback);
router.use("/admin", admin);

export default router;

