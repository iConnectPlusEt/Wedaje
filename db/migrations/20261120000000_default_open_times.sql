-- Companions without open times get the default: every day 10:00-20:00 Addis time, so they show up for customers.
INSERT INTO "Availability" ("id", "profileId", "weekday", "startMin", "endMin")
SELECT 'def_' || p."id" || '_' || d.weekday, p."id", d.weekday, 600, 1200
FROM "CompanionProfile" p
CROSS JOIN generate_series(0, 6) AS d(weekday)
WHERE NOT EXISTS (SELECT 1 FROM "Availability" a WHERE a."profileId" = p."id");

UPDATE "CompanionProfile" SET "availabilityConfirmedAt" = now() WHERE "availabilityConfirmedAt" IS NULL;
