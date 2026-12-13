const { AppError } = require('../../utils/AppError');
const eventsRepository = require('../events/events.repository');
const bookingsRepository = require('./bookings.repository');

// MySQL bookings.total_amount is DECIMAL(12, 2): max 9,999,999,999.99 (999,999,999,999 cents)
const MAX_BOOKING_TOTAL_CENTS = 999999999999;

function parsePriceToCents(price) {
  const raw = typeof price === 'number' ? price.toFixed(2) : String(price).trim();
  const match = raw.match(/^(\d+)(?:\.(\d{1,2}))?$/);
  if (!match) {
    return Math.round(Number(price) * 100);
  }
  return Number(match[1]) * 100 + Number((match[2] || '').padEnd(2, '0'));
}

function formatCentsToDecimal(cents) {
  const padded = String(cents).padStart(3, '0');
  return `${padded.slice(0, -2)}.${padded.slice(-2)}`;
}

function calculateBookingAmounts(ticketPrice, tickets) {
  const unitPriceCents = parsePriceToCents(ticketPrice);
  const totalCents = unitPriceCents * tickets;

  if (!Number.isSafeInteger(totalCents) || totalCents > MAX_BOOKING_TOTAL_CENTS) {
    throw new AppError(
      'Booking total amount exceeds the maximum supported transaction limit.',
      400,
      'BOOKING_AMOUNT_OVERFLOW'
    );
  }

  return {
    unitPriceSnapshot: formatCentsToDecimal(unitPriceCents),
    totalAmount: formatCentsToDecimal(totalCents),
  };
}

function toBookingDto(booking) {
  return {
    id: booking.id,
    userId: booking.userId,
    eventId: booking.eventId,
    quantity: Number(booking.quantity),
    unitPriceSnapshot: Number(booking.unitPriceSnapshot),
    totalAmount: Number(booking.totalAmount),
    status: booking.status,
    bookedAt: booking.bookedAt,
    cancelledAt: booking.cancelledAt,
    createdAt: booking.createdAt,
    updatedAt: booking.updatedAt,
    ...(booking.event
      ? {
          event: {
            ...booking.event,
            ticketPrice: Number(booking.event.ticketPrice),
          },
        }
      : {}),
  };
}

async function bookTickets(eventId, userId, tickets) {
  return eventsRepository.runInTransaction(async (tx) => {
    // 1. Lock the event row first to prevent concurrent overselling or stale seat updates
    const event = await eventsRepository.lockEventByIdForUpdate(tx, eventId);
    if (!event) {
      throw new AppError('Event not found.', 404, 'EVENT_NOT_FOUND');
    }

    const eventDate =
      event.eventDate instanceof Date ? event.eventDate : new Date(event.eventDate);
    if (eventDate.getTime() <= Date.now()) {
      throw new AppError(
        'Cannot book tickets for an event that has already started.',
        409,
        'EVENT_ALREADY_STARTED'
      );
    }

    const availableSeats = Number(event.availableSeats);
    if (availableSeats < tickets) {
      throw new AppError(
        availableSeats === 0
          ? 'This event is sold out.'
          : 'Not enough available seats remaining for your request.',
        409,
        'INSUFFICIENT_SEATS'
      );
    }

    // 2. Calculate & validate DECIMAL(12,2) monetary snapshot before deducting seats
    const { unitPriceSnapshot, totalAmount } = calculateBookingAmounts(
      event.ticketPrice,
      tickets
    );

    // 3. Atomically decrement available seats within the same transaction
    const affectedRows = await eventsRepository.decrementAvailableSeats(
      tx,
      eventId,
      tickets
    );
    if (affectedRows !== 1) {
      throw new AppError(
        'Not enough available seats remaining for your request.',
        409,
        'INSUFFICIENT_SEATS'
      );
    }

    const booking = await bookingsRepository.createBooking(
      {
        userId,
        eventId,
        quantity: tickets,
        unitPriceSnapshot,
        totalAmount,
        status: 'CONFIRMED',
      },
      tx
    );

    return { booking: toBookingDto(booking) };
  });
}

async function getMyBookings(userId, query) {
  const { page = 1, limit = 10, status } = query;
  const skip = (page - 1) * limit;

  const { bookings, total } = await bookingsRepository.findUserBookingsWithCount({
    userId,
    status,
    skip,
    take: limit,
  });

  return {
    bookings: bookings.map(toBookingDto),
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

async function cancelBooking(bookingId, userId) {
  const initialBooking = await bookingsRepository.findById(bookingId);
  if (!initialBooking) {
    throw new AppError('Booking not found.', 404, 'BOOKING_NOT_FOUND');
  }

  return eventsRepository.runInTransaction(async (tx) => {
    // 1. Always lock the event row first to match booking/capacity lock ordering
    const event = await eventsRepository.lockEventByIdForUpdate(
      tx,
      initialBooking.eventId
    );
    if (!event) {
      throw new AppError('Event not found.', 404, 'EVENT_NOT_FOUND');
    }

    // 2. Lock and re-read the booking row second inside the same transaction
    const booking = await bookingsRepository.lockBookingByIdForUpdate(tx, bookingId);
    if (!booking) {
      throw new AppError('Booking not found.', 404, 'BOOKING_NOT_FOUND');
    }

    if (booking.userId !== userId) {
      throw new AppError(
        'You do not have permission to cancel this booking.',
        403,
        'FORBIDDEN'
      );
    }

    if (booking.status !== 'CONFIRMED') {
      throw new AppError(
        'This booking has already been cancelled.',
        409,
        'BOOKING_ALREADY_CANCELLED'
      );
    }

    const eventDate =
      event.eventDate instanceof Date ? event.eventDate : new Date(event.eventDate);
    if (eventDate.getTime() <= Date.now()) {
      throw new AppError(
        'Cannot cancel booking after the event has started.',
        409,
        'EVENT_ALREADY_STARTED'
      );
    }

    const restoredRows = await eventsRepository.incrementAvailableSeats(
      tx,
      event.id,
      Number(booking.quantity)
    );
    if (restoredRows !== 1) {
      throw new AppError(
        'Unable to restore seats within event capacity bounds.',
        409,
        'SEAT_RESTORATION_FAILED'
      );
    }

    const updatedBooking = await bookingsRepository.markBookingCancelled(
      bookingId,
      new Date(),
      tx
    );

    return { booking: toBookingDto(updatedBooking) };
  });
}

module.exports = {
  toBookingDto,
  bookTickets,
  getMyBookings,
  cancelBooking,
};
