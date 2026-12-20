import ContestReminder from "../models/ContestReminder.js";
import {
  isContestReminderEmailConfigured,
  sendContestReminderEmail,
} from "./contest-reminder-email.service.js";

const MAX_ATTEMPTS = 3;
const SENDING_LEASE_MS = 5 * 60 * 1000;
let isProcessing = false;
let schedulerTimer;

export const processDueContestReminders = async (
  sendEmail = sendContestReminderEmail,
  now = () => new Date()
) => {
  if (isProcessing || !isContestReminderEmailConfigured()) return;

  isProcessing = true;
  try {
    while (true) {
      const currentTime = now();
      const reminder = await ContestReminder.findOneAndUpdate(
        {
          status: { $in: ["pending", "sending"] },
          reminderAt: { $lte: currentTime },
          nextAttemptAt: { $lte: currentTime },
          attempts: { $lt: MAX_ATTEMPTS },
        },
        {
          $set: {
            status: "sending",
            nextAttemptAt: new Date(currentTime.getTime() + SENDING_LEASE_MS),
          },
          $inc: { attempts: 1 },
        },
        { new: true, sort: { reminderAt: 1 } }
      );

      if (!reminder) break;

      try {
        await sendEmail(reminder);
        await ContestReminder.updateOne(
          { _id: reminder._id, status: "sending" },
          { $set: { status: "sent", sentAt: now(), lastError: null } }
        );
      } catch (error) {
        const isFinalAttempt = reminder.attempts >= MAX_ATTEMPTS;
        const retryAt = new Date(now().getTime() + reminder.attempts * 60 * 1000);
        await ContestReminder.updateOne(
          { _id: reminder._id, status: "sending" },
          {
            $set: {
              status: isFinalAttempt ? "failed" : "pending",
              nextAttemptAt: retryAt,
              lastError: String(error?.message || "Email delivery failed").slice(0, 500),
            },
          }
        );
        console.error(
          `Contest reminder ${reminder._id} email attempt ${reminder.attempts} failed:`,
          error
        );
      }
    }
  } catch (error) {
    console.error("Could not process due contest reminders:", error);
  } finally {
    isProcessing = false;
  }
};

export const startContestReminderScheduler = () => {
  if (schedulerTimer) return;

  if (!isContestReminderEmailConfigured()) {
    console.warn(
      "Contest email reminders are disabled. Check SMTP_HOST, SMTP_FROM, SMTP_PORT, and SMTP credentials."
    );
    return;
  }

  void processDueContestReminders();
  schedulerTimer = setInterval(() => {
    void processDueContestReminders();
  }, 30 * 1000);
  schedulerTimer.unref();
};
