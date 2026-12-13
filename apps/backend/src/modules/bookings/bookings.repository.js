const { prisma } = require('../../config/prisma');

const BOOKING_EVENT_SELECT = {
  id: true,
  eventCode: true,
  name: true,
  venue: true,
  category: true,
  eventDate: true,
  ticketPrice: true,
  totalSeats: true,
  availableSeats: true,
};

async function createBooking(data, db = prisma) {
  return db.booking.create({
    data,
    include: {
      event: {
        select: BOOKING_EVENT_SELECT,
      },
    },
  });
}

async function findById(id, db = prisma) {
  return db.booking.findUnique({
    where: { id },
  });
}

async function lockBookingByIdForUpdate(tx, id) {
  const rows = await tx.$queryRaw`
    SELECT
      id,
      user_id AS userId,
      event_id AS eventId,
      quantity,
      unit_price_snapshot AS unitPriceSnapshot,
      total_amount AS totalAmount,
      status,
      booked_at AS bookedAt,
      cancelled_at AS cancelledAt,
      created_at AS createdAt,
      updated_at AS updatedAt
    FROM bookings
    WHERE id = ${id}
    FOR UPDATE
  `;

  return rows[0] || null;
}

async function findUserBookingsWithCount({ userId, status, skip, take }) {
  const where = {
    userId,
    ...(status ? { status } : {}),
  };

  const [bookings, total] = await prisma.$transaction([
    prisma.booking.findMany({
      where,
      include: {
        event: {
          select: BOOKING_EVENT_SELECT,
        },
      },
      orderBy: [{ bookedAt: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
      skip,
      take,
    }),
    prisma.booking.count({ where }),
  ]);

  return { bookings, total };
}

async function markBookingCancelled(id, cancelledAt, db = prisma) {
  return db.booking.update({
    where: { id },
    data: {
      status: 'CANCELLED',
      cancelledAt,
    },
    include: {
      event: {
        select: BOOKING_EVENT_SELECT,
      },
    },
  });
}

module.exports = {
  createBooking,
  findById,
  lockBookingByIdForUpdate,
  findUserBookingsWithCount,
  markBookingCancelled,
};
