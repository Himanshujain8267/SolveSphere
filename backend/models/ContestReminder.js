import mongoose from "mongoose";

const contestReminderSchema = new mongoose.Schema(
  {
    firebaseUid: { type: String, required: true },
    contestKey: { type: String, required: true },
    site: { type: String, required: true },
    name: { type: String, required: true },
    url: { type: String, required: true },
    startTime: { type: Date, required: true },
    reminderAt: { type: Date, required: true },
    timeZone: { type: String, required: true, default: "UTC" },
    recipientEmail: { type: String, required: true, lowercase: true },
    displayName: { type: String, default: "" },
    status: {
      type: String,
      enum: ["pending", "sending", "sent", "failed", "cancelled"],
      default: "pending",
      required: true,
    },
    attempts: { type: Number, default: 0, required: true },
    nextAttemptAt: { type: Date, required: true },
    sentAt: { type: Date, default: null },
    lastError: { type: String, default: null },
  },
  { timestamps: true }
);

contestReminderSchema.index(
  { firebaseUid: 1, contestKey: 1 },
  { unique: true }
);
contestReminderSchema.index({ status: 1, nextAttemptAt: 1, reminderAt: 1 });

const ContestReminder = mongoose.model("ContestReminder", contestReminderSchema);

export default ContestReminder;
