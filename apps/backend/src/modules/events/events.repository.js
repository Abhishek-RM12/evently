const { prisma } = require('../../config/prisma');

async function runInTransaction(callback) {
  return prisma.$transaction(async (tx) => callback(tx));
}

async function findByEventCode(eventCode, db = prisma) {
  return db.event.findUnique({
    where: { eventCode },
  });
}

async function createEvent(data, db = prisma) {
  return db.event.create({
    data,
  });
}

async function findById(id, db = prisma) {
  return db.event.findUnique({
    where: { id },
  });
}

/**
 * Acquires an InnoDB row-level FOR UPDATE lock on an event inside an active transaction.
 * Shared across capacity edits (Phase 2) and ticket booking/cancellation (Phase 3)
 * to preserve consistent lock ordering and prevent lost updates.
 */
async function lockEventByIdForUpdate(tx, id) {
  const rows = await tx.$queryRaw`
    SELECT
      id,
      event_code AS eventCode,
      name,
      description,
      venue,
      category,
      event_date AS eventDate,
      ticket_price AS ticketPrice,
      total_seats AS totalSeats,
      available_seats AS availableSeats,
      created_by_id AS createdById,
      created_at AS createdAt,
      updated_at AS updatedAt
    FROM events
    WHERE id = ${id}
    FOR UPDATE
  `;

  return rows[0] || null;
}

async function findManyWithCount({ where, orderBy, skip, take }) {
  const [events, total] = await prisma.$transaction([
    prisma.event.findMany({
      where,
      orderBy,
      skip,
      take,
    }),
    prisma.event.count({ where }),
  ]);

  return { events, total };
}

async function updateEventById(id, data, db = prisma) {
  return db.event.update({
    where: { id },
    data,
  });
}

async function countBookingsByEventId(eventId, db = prisma) {
  return db.booking.count({
    where: { eventId },
  });
}

async function deleteEventById(id, db = prisma) {
  return db.event.delete({
    where: { id },
  });
}

async function decrementAvailableSeats(tx, eventId, quantity) {
  return tx.$executeRaw`
    UPDATE events
    SET available_seats = available_seats - ${quantity}, updated_at = NOW(3)
    WHERE id = ${eventId} AND available_seats >= ${quantity}
  `;
}

async function incrementAvailableSeats(tx, eventId, quantity) {
  return tx.$executeRaw`
    UPDATE events
    SET available_seats = available_seats + ${quantity}, updated_at = NOW(3)
    WHERE id = ${eventId} AND available_seats + ${quantity} <= total_seats
  `;
}

module.exports = {
  runInTransaction,
  findByEventCode,
  findById,
  lockEventByIdForUpdate,
  findManyWithCount,
  createEvent,
  updateEventById,
  countBookingsByEventId,
  deleteEventById,
  decrementAvailableSeats,
  incrementAvailableSeats,
};
