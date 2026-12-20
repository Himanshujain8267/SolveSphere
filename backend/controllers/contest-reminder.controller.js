import ContestReminder from "../models/ContestReminder.js";
import { isContestReminderEmailConfigured } from "../services/contest-reminder-email.service.js";
import { createContestReminderDetails } from "../services/contest-reminder.service.js";

const getUserEmailError = (user) => {
  if (!user?.email) {
    return "A verified email address is required for contest reminders.";
  }
  if (!user.emailVerified) {
    return "Verify your email address before creating contest reminders.";
  }
  return null;
};

const sendServerError = (res, error, message) => {
  console.error(message, error);
  return res.status(500).json({
    success: false,
    message,
    error: process.env.NODE_ENV === "development" ? error.message : undefined,
  });
};

export const listContestReminders = async (req, res) => {
  try {
    const reminders = await ContestReminder.find({
      firebaseUid: req.user.firebaseUid,
      status: { $in: ["pending", "sending"] },
      startTime: { $gt: new Date() },
    })
      .select("site name url startTime reminderAt recipientEmail status")
      .sort({ startTime: 1 })
      .lean();

    return res.status(200).json({ success: true, data: reminders });
  } catch (error) {
    return sendServerError(res, error, "Could not load contest reminders.");
  }
};

export const createContestReminder = async (req, res) => {
  if (!isContestReminderEmailConfigured()) {
    return res.status(503).json({
      success: false,
      message: "Email reminders are unavailable. Check the backend SMTP settings.",
    });
  }

  const emailError = getUserEmailError(req.user);
  if (emailError) {
    return res.status(403).json({ success: false, message: emailError });
  }

  let details;
  try {
    details = createContestReminderDetails(req.body);
  } catch (error) {
    return res.status(400).json({ success: false, message: error.message });
  }

  try {
    let reminder = await ContestReminder.findOne({
      firebaseUid: req.user.firebaseUid,
      contestKey: details.contestKey,
    });

    if (reminder && ["pending", "sending"].includes(reminder.status)) {
      return res.status(200).json({ success: true, data: reminder });
    }
    if (reminder?.status === "sent") {
      return res.status(409).json({
        success: false,
        message: "The reminder email for this contest has already been sent.",
      });
    }

    const reminderValues = {
      ...details,
      firebaseUid: req.user.firebaseUid,
      recipientEmail: req.user.email,
      displayName: req.user.displayName,
      status: "pending",
      attempts: 0,
      sentAt: null,
      lastError: null,
      nextAttemptAt: details.reminderAt,
    };

    if (reminder) {
      Object.assign(reminder, reminderValues);
      await reminder.save();
    } else {
      try {
        reminder = await ContestReminder.create(reminderValues);
      } catch (error) {
        if (error?.code !== 11000) throw error;
        reminder = await ContestReminder.findOne({
          firebaseUid: req.user.firebaseUid,
          contestKey: details.contestKey,
        });
        if (!reminder || !["pending", "sending"].includes(reminder.status)) {
          throw error;
        }
      }
    }

    return res.status(201).json({ success: true, data: reminder });
  } catch (error) {
    return sendServerError(res, error, "Could not create contest reminder.");
  }
};

export const cancelContestReminder = async (req, res) => {
  try {
    const reminder = await ContestReminder.findOneAndUpdate(
      {
        _id: req.params.reminderId,
        firebaseUid: req.user.firebaseUid,
        status: "pending",
      },
      { $set: { status: "cancelled" } },
      { new: true }
    );

    if (!reminder) {
      return res.status(404).json({
        success: false,
        message: "Pending contest reminder not found.",
      });
    }

    return res.status(200).json({ success: true, data: reminder });
  } catch (error) {
    if (error?.name === "CastError") {
      return res.status(400).json({
        success: false,
        message: "Contest reminder ID is invalid.",
      });
    }
    return sendServerError(res, error, "Could not cancel contest reminder.");
  }
};
