-- Companions without open times get the default: every day 10:00-20:00 Addis time, so they show up for customers.
WITH RECURSIVE d(weekday) AS (SELECT 0 UNION ALL SELECT weekday + 1 FROM d WHERE weekday < 6)
INSERT INTO "Availability" ("id", "profileId", "weekday", "startMin", "endMin")
SELECT 'def_' || p."id" || '_' || d.weekday, p."id", d.weekday, 600, 1200
FROM "CompanionProfile" p, d
WHERE NOT EXISTS (SELECT 1 FROM "Availability" a WHERE a."profileId" = p."id");

UPDATE "CompanionProfile" SET "availabilityConfirmedAt" = CURRENT_TIMESTAMP WHERE "availabilityConfirmedAt" IS NULL;
