const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  "\"": "&quot;",
  "'": "&#39;",
})[character]);

export const isContestReminderEmailConfigured = (environment = process.env) => {
  return Boolean(environment.RESEND_API_KEY && environment.RESEND_FROM);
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

  const message = buildContestReminderEmail(reminder, reminder.displayName);
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: process.env.RESEND_FROM,
      to: [reminder.recipientEmail],
      ...message,
    }),
    signal: AbortSignal.timeout(15000),
  });

  let payload;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    throw new Error(
      `Resend email request failed (${response.status}): ${payload?.message || "Unknown error"}`
    );
  }

  return payload;
};
