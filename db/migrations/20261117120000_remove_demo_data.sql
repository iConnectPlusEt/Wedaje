-- Removes every demo account, demo venue and anything attached to them, so the live site starts empty.
-- Demo rows are recognisable by their fixed ids (usr_*, ven_*); real accounts get random ids, so they are never touched.
UPDATE "Verification" SET "reviewerId" = NULL WHERE "reviewerId" LIKE 'usr\_%';
DELETE FROM "Message"     WHERE "bookingId" IN (SELECT "id" FROM "Booking" WHERE "customerId" LIKE 'usr\_%' OR "companionId" LIKE 'usr\_%' OR "venueId" LIKE 'ven\_%');
DELETE FROM "SafetyAlert" WHERE "bookingId" IN (SELECT "id" FROM "Booking" WHERE "customerId" LIKE 'usr\_%' OR "companionId" LIKE 'usr\_%' OR "venueId" LIKE 'ven\_%') OR "userId" LIKE 'usr\_%';
DELETE FROM "Report"      WHERE "bookingId" IN (SELECT "id" FROM "Booking" WHERE "customerId" LIKE 'usr\_%' OR "companionId" LIKE 'usr\_%' OR "venueId" LIKE 'ven\_%') OR "reporterId" LIKE 'usr\_%';
DELETE FROM "Review"      WHERE "bookingId" IN (SELECT "id" FROM "Booking" WHERE "customerId" LIKE 'usr\_%' OR "companionId" LIKE 'usr\_%' OR "venueId" LIKE 'ven\_%');
DELETE FROM "Payment"     WHERE "bookingId" IN (SELECT "id" FROM "Booking" WHERE "customerId" LIKE 'usr\_%' OR "companionId" LIKE 'usr\_%' OR "venueId" LIKE 'ven\_%');
DELETE FROM "Booking"     WHERE "customerId" LIKE 'usr\_%' OR "companionId" LIKE 'usr\_%' OR "venueId" LIKE 'ven\_%';
DELETE FROM "AuditLog"    WHERE "actorId" LIKE 'usr\_%';
DELETE FROM "Verification" WHERE "userId" LIKE 'usr\_%';
DELETE FROM "CompanionProfile" WHERE "userId" LIKE 'usr\_%';
DELETE FROM "User"        WHERE "id" LIKE 'usr\_%';
DELETE FROM "Venue"       WHERE "id" LIKE 'ven\_%';
