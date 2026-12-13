-- CreateTable
CREATE TABLE `users` (
    `id` CHAR(36) NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `email` VARCHAR(255) NOT NULL,
    `password_hash` VARCHAR(255) NOT NULL,
    `role` ENUM('USER', 'ADMIN') NOT NULL DEFAULT 'USER',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `users_email_key`(`email`),
    INDEX `users_role_idx`(`role`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `events` (
    `id` CHAR(36) NOT NULL,
    `event_code` VARCHAR(64) NOT NULL,
    `name` VARCHAR(200) NOT NULL,
    `description` TEXT NULL,
    `venue` VARCHAR(200) NOT NULL,
    `category` VARCHAR(100) NOT NULL,
    `event_date` DATETIME(3) NOT NULL,
    `ticket_price` DECIMAL(10, 2) NOT NULL,
    `total_seats` INTEGER NOT NULL,
    `available_seats` INTEGER NOT NULL,
    `created_by_id` CHAR(36) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `events_event_code_key`(`event_code`),
    INDEX `events_event_date_idx`(`event_date`),
    INDEX `events_category_idx`(`category`),
    INDEX `events_venue_idx`(`venue`),
    INDEX `events_ticket_price_idx`(`ticket_price`),
    INDEX `events_name_idx`(`name`),
    INDEX `events_created_by_id_idx`(`created_by_id`),
    PRIMARY KEY (`id`),
    CONSTRAINT `chk_events_ticket_price_non_negative` CHECK (`ticket_price` >= 0),
    CONSTRAINT `chk_events_total_seats_non_negative` CHECK (`total_seats` >= 0),
    CONSTRAINT `chk_events_available_seats_non_negative` CHECK (`available_seats` >= 0),
    CONSTRAINT `chk_events_available_lte_total_seats` CHECK (`available_seats` <= `total_seats`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `bookings` (
    `id` CHAR(36) NOT NULL,
    `user_id` CHAR(36) NOT NULL,
    `event_id` CHAR(36) NOT NULL,
    `quantity` INTEGER NOT NULL,
    `unit_price_snapshot` DECIMAL(10, 2) NOT NULL,
    `total_amount` DECIMAL(12, 2) NOT NULL,
    `status` ENUM('CONFIRMED', 'CANCELLED') NOT NULL DEFAULT 'CONFIRMED',
    `booked_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `cancelled_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `bookings_user_id_booked_at_idx`(`user_id`, `booked_at`),
    INDEX `bookings_event_id_status_idx`(`event_id`, `status`),
    PRIMARY KEY (`id`),
    CONSTRAINT `chk_bookings_quantity_positive` CHECK (`quantity` >= 1),
    CONSTRAINT `chk_bookings_unit_price_non_negative` CHECK (`unit_price_snapshot` >= 0),
    CONSTRAINT `chk_bookings_total_amount_non_negative` CHECK (`total_amount` >= 0)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `events` ADD CONSTRAINT `events_created_by_id_fkey` FOREIGN KEY (`created_by_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bookings` ADD CONSTRAINT `bookings_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bookings` ADD CONSTRAINT `bookings_event_id_fkey` FOREIGN KEY (`event_id`) REFERENCES `events`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
