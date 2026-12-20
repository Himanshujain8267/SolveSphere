import express from "express";
import {
  cancelContestReminder,
  createContestReminder,
  listContestReminders,
} from "../controllers/contest-reminder.controller.js";
import authMiddleware from "../middlewares/auth.middleware.js";

const contestReminderRouter = express.Router();

contestReminderRouter.use(authMiddleware);
contestReminderRouter.get("/", listContestReminders);
contestReminderRouter.post("/", createContestReminder);
contestReminderRouter.delete("/:reminderId", cancelContestReminder);

export default contestReminderRouter;
