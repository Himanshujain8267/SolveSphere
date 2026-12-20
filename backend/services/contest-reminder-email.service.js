import nodemailer from "nodemailer";

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  "\"": "&quot;",
  "'": "&#39;",
})[character]);

export const isContestReminderEmailConfigured = (environment = process.env) => {
  const port = Number(environment.SMTP_PORT || 587);
  return Boolean(
    environment.SMTP_HOST
    && environment.SMTP_FROM
    && (Boolean(environment.SMTP_USER) === Boolean(environment.SMTP_PASS))
    && Number.isInteger(port)
    && port >= 1
    && port <= 65535
  );
};

export const buildContestReminderEmail = (reminder, displayName = "") => {
  const contestName = escapeHtml(reminder.name);
  const site = escapeHtml(reminder.site);
  const url = escapeHtml(reminder.url);
  const recipientName = displayName ? ` ${escapeHtml(displayName)}` : "";
  const startTime = new Intl.DateTimeFormat("en", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: reminder.timeZone || "UTC",
    timeZoneName: "short",
  }).format(new Date(reminder.startTime));

  return {
    subject: `Reminder: ${reminder.name} starts in 1 hour`,
    text: [
      `Hello${displayName ? ` ${displayName}` : ""},`,
      "",
      `${reminder.name} on ${reminder.site} starts in one hour.`,
      `Start time: ${startTime}`,
      `Join the contest: ${reminder.url}`,
    ].join("\n"),
    html: [
      `<p>Hello${recipientName},</p>`,
      `<p><strong>${contestName}</strong> on ${site} starts in one hour.</p>`,
      `<p>Start time: ${escapeHtml(startTime)}</p>`,
      `<p><a href="${url}">Open the contest</a></p>`,
    ].join(""),
  };
};

export const sendContestReminderEmail = async (reminder) => {
  if (!isContestReminderEmailConfigured()) {
    throw new Error("Contest reminder email is not configured.");
  }

  const port = Number(process.env.SMTP_PORT || 587);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("SMTP_PORT must be a valid port number.");
  }

  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: process.env.SMTP_SECURE === "true" || port === 465,
    connectionTimeout: 15000,
    greetingTimeout: 15000,
    socketTimeout: 30000,
    ...(process.env.SMTP_USER
      ? { auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } }
      : {}),
  });
  const message = buildContestReminderEmail(reminder, reminder.displayName);

  return transport.sendMail({
    from: process.env.SMTP_FROM,
    to: reminder.recipientEmail,
    ...message,
  });
};
