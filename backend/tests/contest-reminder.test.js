import assert from "node:assert/strict";
import test from "node:test";
import {
  buildContestReminderEmail,
  isContestReminderEmailConfigured,
  sendContestReminderEmail,
} from "../services/contest-reminder-email.service.js";
import {
  CONTEST_REMINDER_LEAD_TIME_MS,
  createContestReminderDetails,
} from "../services/contest-reminder.service.js";

const now = new Date("2026-12-18T10:00:00.000Z");

test("contest reminders are scheduled one hour before the contest", () => {
  const startTime = new Date(now.getTime() + (3 * 60 * 60 * 1000));
  const reminder = createContestReminderDetails({
    site: "Codeforces",
    name: "Codeforces Round",
    url: "https://codeforces.com/contests/123",
    startTime: startTime.toISOString(),
    timeZone: "Asia/Kolkata",
  }, now);

  assert.equal(
    reminder.reminderAt.getTime(),
    startTime.getTime() - CONTEST_REMINDER_LEAD_TIME_MS
  );
  assert.equal(reminder.timeZone, "Asia/Kolkata");
  assert.equal(reminder.contestKey.length, 64);
});

test("contest reminders reject invalid, unsafe, and too-soon contests", () => {
  const contest = {
    site: "Codeforces",
    name: "Codeforces Round",
    url: "https://codeforces.com/contests/123",
    startTime: new Date(now.getTime() + (2 * 60 * 60 * 1000)).toISOString(),
  };

  assert.throws(
    () => createContestReminderDetails({
      ...contest,
      startTime: new Date(now.getTime() + CONTEST_REMINDER_LEAD_TIME_MS).toISOString(),
    }, now),
    /at least one hour/
  );
  assert.throws(
    () => createContestReminderDetails({ ...contest, url: "http://codeforces.com/contests/123" }, now),
    /official HTTPS/
  );
  assert.throws(
    () => createContestReminderDetails({ ...contest, url: "https://attacker.example/contest" }, now),
    /official HTTPS/
  );
  assert.throws(
    () => createContestReminderDetails({ ...contest, timeZone: "Not/A_Timezone" }, now),
    /Time zone is invalid/
  );
});

test("email reminder content escapes HTML and formats the selected time zone", () => {
  const message = buildContestReminderEmail({
    name: "<contest>",
    site: "Codeforces",
    url: "https://codeforces.com/contest/123?a=1&b=2",
    startTime: "2026-12-18T14:00:00.000Z",
    timeZone: "Asia/Kolkata",
  }, "<student>");

  assert.match(message.subject, /<contest>/);
  assert.match(message.html, /&lt;contest&gt;/);
  assert.match(message.html, /&lt;student&gt;/);
  assert.match(message.html, /Asia\/Calcutta|GMT\+5:30/);
  assert.match(message.html, /a=1&amp;b=2/);
  assert.doesNotMatch(message.html, /<contest>/);
});

test("email delivery configuration requires a Resend API key and sender", () => {
  assert.equal(isContestReminderEmailConfigured({}), false);
  assert.equal(isContestReminderEmailConfigured({
    RESEND_API_KEY: "re_test",
  }), false);
  assert.equal(isContestReminderEmailConfigured({
    RESEND_API_KEY: "re_test",
    RESEND_FROM: "onboarding@resend.dev",
  }), true);
});

test("Resend delivery sends the verified recipient and API authorization", async () => {
  const originalFetch = globalThis.fetch;
  const originalApiKey = process.env.RESEND_API_KEY;
  const originalFrom = process.env.RESEND_FROM;
  let request;

  process.env.RESEND_API_KEY = "re_test";
  process.env.RESEND_FROM = "onboarding@resend.dev";
  globalThis.fetch = async (url, options) => {
    request = { url, options };
    return new Response(JSON.stringify({ id: "email-id" }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };

  try {
    const result = await sendContestReminderEmail({
      name: "Codeforces Round",
      site: "Codeforces",
      url: "https://codeforces.com/contest/123",
      startTime: "2026-12-20T14:00:00.000Z",
      timeZone: "UTC",
      recipientEmail: "student@example.com",
      displayName: "Student",
    });
    const body = JSON.parse(request.options.body);

    assert.equal(request.url, "https://api.resend.com/emails");
    assert.equal(request.options.headers.Authorization, "Bearer re_test");
    assert.deepEqual(body.to, ["student@example.com"]);
    assert.equal(body.from, "onboarding@resend.dev");
    assert.equal(result.id, "email-id");
  } finally {
    globalThis.fetch = originalFetch;
    if (originalApiKey === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = originalApiKey;
    if (originalFrom === undefined) delete process.env.RESEND_FROM;
    else process.env.RESEND_FROM = originalFrom;
  }
});
