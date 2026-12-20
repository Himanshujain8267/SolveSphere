import { createHash } from "node:crypto";

export const CONTEST_REMINDER_LEAD_TIME_MS = 60 * 60 * 1000;

const contestHosts = {
  AtCoder: ["atcoder.jp"],
  CodeChef: ["codechef.com"],
  Codeforces: ["codeforces.com"],
  HackerRank: ["hackerrank.com"],
  LeetCode: ["leetcode.com"],
  Topcoder: ["topcoder.com"],
};

const isAllowedContestUrl = (url, site) => (
  url.protocol === "https:"
  && contestHosts[site]?.some((host) => (
    url.hostname === host || url.hostname.endsWith(`.${host}`)
  ))
);

export const createContestReminderDetails = (input, now = new Date()) => {
  const site = typeof input?.site === "string" ? input.site.trim() : "";
  const name = typeof input?.name === "string" ? input.name.trim() : "";
  const startTime = new Date(input?.startTime);

  if (!contestHosts[site]) {
    throw new Error("Choose a supported contest platform.");
  }
  if (!name || name.length > 200 || /[\r\n]/.test(name)) {
    throw new Error("Contest name must be between 1 and 200 characters.");
  }
  if (!Number.isFinite(startTime.getTime())) {
    throw new Error("Contest start time is invalid.");
  }
  if (startTime.getTime() <= now.getTime() + CONTEST_REMINDER_LEAD_TIME_MS) {
    throw new Error("Reminders can only be set at least one hour before a contest.");
  }

  let url;
  try {
    url = new URL(input?.url);
  } catch {
    throw new Error("Contest link is invalid.");
  }
  if (!isAllowedContestUrl(url, site)) {
    throw new Error("Contest link must use the official HTTPS site.");
  }

  const timeZone = typeof input?.timeZone === "string" ? input.timeZone : "UTC";
  try {
    new Intl.DateTimeFormat("en", { timeZone }).format(startTime);
  } catch {
    throw new Error("Time zone is invalid.");
  }

  const normalizedStartTime = startTime.toISOString();
  const contestKey = createHash("sha256")
    .update(`${site.toLowerCase()}|${name.toLowerCase()}|${normalizedStartTime}`)
    .digest("hex");

  return {
    contestKey,
    site,
    name,
    url: url.toString(),
    startTime,
    reminderAt: new Date(startTime.getTime() - CONTEST_REMINDER_LEAD_TIME_MS),
    timeZone,
  };
};
