-- Tighten events.total_seats database check constraint from >= 0 to >= 1
ALTER TABLE `events` DROP CHECK `chk_events_total_seats_non_negative`;
ALTER TABLE `events` ADD CONSTRAINT `chk_events_total_seats_positive` CHECK (`total_seats` >= 1);
