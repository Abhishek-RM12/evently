-- Create isolated test database alongside the development database
CREATE DATABASE IF NOT EXISTS `event_booking_test`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

-- Grant application user full privileges on both dev and test schemas
GRANT ALL PRIVILEGES ON `event_booking_dev`.* TO 'event_app'@'%';
GRANT ALL PRIVILEGES ON `event_booking_test`.* TO 'event_app'@'%';
FLUSH PRIVILEGES;
