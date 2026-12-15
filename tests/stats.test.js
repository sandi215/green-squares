import { test } from "node:test";
import assert from "node:assert/strict";
import { computeStats } from "../netlify/functions/github-stats.js";

const profile = {
  login: "octo", name: "Octo", avatar_url: "https://example.com/a.png",
  public_repos: 3, followers: 10, created_at: "2020-01-01T00:00:00Z",
};
const repos = [
  { name: "a", language: "JavaScript", size: 300, stargazers_count: 50, forks_count: 5,
    created_at: "2026-02-01T00:00:00Z", pushed_at: "2026-11-01T00:00:00Z" },
  { name: "b", language: "Python", size: 100, stargazers_count: 10, forks_count: 1,
    created_at: "2025-02-01T00:00:00Z", pushed_at: "2026-10-01T00:00:00Z" },
  { name: "c", language: "JavaScript", size: 100, stargazers_count: 0, forks_count: 0,
    created_at: "2026-03-01T00:00:00Z", pushed_at: "2026-03-02T00:00:00Z" },
];
const ev = (d, h = "23", type = "PushEvent") => ({ type, created_at: `${d}T${h}:00:00Z` });
const events = [
  ev("2026-10-01"), ev("2026-10-02"), ev("2026-10-03"), // 3-day streak
  ev("2026-10-10", "10", "IssuesEvent"),
  ev("2026-11-05"),
];

test("counts 2026 repos, stars, forks", () => {
  const s = computeStats(profile, repos, events);
  assert.equal(s.repos2026, 2);
  assert.equal(s.reposPushed2026, 3);
  assert.equal(s.starsTotal, 60);
  assert.equal(s.forksTotal, 6);
  assert.equal(s.joinedYear, 2020);
});

test("language share is a percentage", () => {
  const s = computeStats(profile, repos, events);
  assert.deepEqual(s.topLanguages[0], { name: "JavaScript", share: 80 });
  assert.deepEqual(s.topLanguages[1], { name: "Python", share: 20 });
});

test("streak, active days, busiest month, monthly, peak hours", () => {
  const s = computeStats(profile, repos, events);
  assert.equal(s.longestStreak, 3);
  assert.equal(s.activeDays, 5);
  assert.equal(s.busiestMonth, "2026-10");
  assert.equal(s.monthly[9], 4); // October
  assert.equal(s.monthly[10], 1); // November
  assert.equal(s.dominantHours, "night");
  assert.equal(s.eventTypes.PushEvent, 4);
});

test("empty activity does not crash or fabricate", () => {
  const s = computeStats(profile, [], []);
  assert.equal(s.repos2026, 0);
  assert.equal(s.longestStreak, 0);
  assert.equal(s.busiestMonth, null);
  assert.deepEqual(s.topLanguages, []);
  assert.deepEqual(s.monthly, Array(12).fill(0));
});
