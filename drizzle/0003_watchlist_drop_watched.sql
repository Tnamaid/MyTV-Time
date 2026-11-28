-- The watchlist is "to watch later": titles that already have a watch leave it (one-off cleanup of imported data).
DELETE FROM `watchlist` WHERE `title_id` IN (SELECT `title_id` FROM `watch` WHERE `title_id` IS NOT NULL);
