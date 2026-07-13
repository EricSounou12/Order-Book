import { prisma } from "@/lib/db/prisma";

const WEAK_TOPIC_THRESHOLD = 50;

export async function getUserMemory(userId: string) {
  return prisma.userMemory.findUnique({ where: { userId } });
}

export async function getWeakTopics(userId: string, limit = 5): Promise<string[]> {
  const weak = await prisma.topicMastery.findMany({
    where: { userId, masteryScore: { lt: WEAK_TOPIC_THRESHOLD } },
    orderBy: { masteryScore: "asc" },
    take: limit,
    include: { topic: { select: { name: true } } },
  });
  return weak.map((w) => w.topic.name);
}

/**
 * Nudges a topic's rolling mastery score after a conversation touches it.
 * `delta` is positive when the student demonstrated understanding, negative
 * when they struggled. Clamped to [0, 100]; unseen topics start at 50.
 */
export async function adjustTopicMastery(userId: string, topicId: string, delta: number) {
  const existing = await prisma.topicMastery.findUnique({
    where: { userId_topicId: { userId, topicId } },
  });

  const nextScore = Math.max(0, Math.min(100, (existing?.masteryScore ?? 50) + delta));

  await prisma.topicMastery.upsert({
    where: { userId_topicId: { userId, topicId } },
    create: {
      userId,
      topicId,
      masteryScore: nextScore,
      timesReviewed: 1,
      lastReviewedAt: new Date(),
    },
    update: {
      masteryScore: nextScore,
      timesReviewed: { increment: 1 },
      lastReviewedAt: new Date(),
    },
  });
}

export async function touchStudyStreak(userId: string) {
  const memory = await prisma.userMemory.findUnique({ where: { userId } });
  if (!memory) return;

  const now = new Date();
  const last = memory.lastStudiedAt;
  const isNewDay = !last || !isSameCalendarDay(last, now);
  if (!isNewDay) return;

  const isConsecutiveDay = last ? isYesterday(last, now) : false;

  await prisma.userMemory.update({
    where: { userId },
    data: {
      lastStudiedAt: now,
      studyStreakDays: isConsecutiveDay ? memory.studyStreakDays + 1 : 1,
    },
  });
}

function isSameCalendarDay(a: Date, b: Date): boolean {
  return a.toDateString() === b.toDateString();
}

function isYesterday(previous: Date, now: Date): boolean {
  const oneDayMs = 24 * 60 * 60 * 1000;
  const diff = now.getTime() - previous.getTime();
  return diff > 0 && diff < 2 * oneDayMs && !isSameCalendarDay(previous, now);
}
