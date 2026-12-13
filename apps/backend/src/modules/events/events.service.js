const { AppError } = require('../../utils/AppError');
const eventsRepository = require('./events.repository');

function toPublicEventDto(event) {
  return {
    id: event.id,
    eventCode: event.eventCode,
    name: event.name,
    description: event.description,
    venue: event.venue,
    category: event.category,
    eventDate: event.eventDate,
    ticketPrice: Number(event.ticketPrice),
    totalSeats: event.totalSeats,
    availableSeats: event.availableSeats,
    createdAt: event.createdAt,
    updatedAt: event.updatedAt,
  };
}

function toAdminEventDto(event) {
  return {
    ...toPublicEventDto(event),
    createdById: event.createdById,
  };
}

async function createEvent(payload, adminUserId) {
  if (payload.eventDate.getTime() <= Date.now()) {
    throw new AppError(
      'Event date and time must be in the future.',
      400,
      'PAST_EVENT_DATE'
    );
  }

  const existing = await eventsRepository.findByEventCode(payload.eventCode);
  if (existing) {
    throw new AppError(
      'An event with this event code already exists.',
      409,
      'EVENT_CODE_ALREADY_EXISTS'
    );
  }

  const availableSeats =
    payload.availableSeats !== undefined
      ? payload.availableSeats
      : payload.totalSeats;

  try {
    const created = await eventsRepository.createEvent({
      eventCode: payload.eventCode,
      name: payload.name,
      description: payload.description ?? null,
      venue: payload.venue,
      category: payload.category,
      eventDate: payload.eventDate,
      ticketPrice: payload.ticketPrice.toFixed(2),
      totalSeats: payload.totalSeats,
      availableSeats,
      createdById: adminUserId,
    });

    return { event: toAdminEventDto(created) };
  } catch (error) {
    if (error && error.code === 'P2002') {
      throw new AppError(
        'An event with this event code already exists.',
        409,
        'EVENT_CODE_ALREADY_EXISTS'
      );
    }
    throw error;
  }
}

function buildEventOrderBy(sortBy = 'eventDate', sortOrder = 'asc') {
  return [{ [sortBy]: sortOrder }, { id: 'asc' }];
}

function buildEventWhereClause(filters = {}) {
  const andConditions = [];
  const now = new Date();

  const dateFilter = {};
  if (!filters.includePast) {
    dateFilter.gte = now;
  }

  if (filters.date) {
    const startOfDay = new Date(`${filters.date}T00:00:00.000Z`);
    const endOfDay = new Date(`${filters.date}T23:59:59.999Z`);
    dateFilter.gte =
      dateFilter.gte && dateFilter.gte > startOfDay ? dateFilter.gte : startOfDay;
    dateFilter.lte = endOfDay;
  }

  if (filters.dateFrom) {
    dateFilter.gte =
      dateFilter.gte && dateFilter.gte > filters.dateFrom
        ? dateFilter.gte
        : filters.dateFrom;
  }

  if (filters.dateTo) {
    dateFilter.lte =
      dateFilter.lte && dateFilter.lte < filters.dateTo
        ? dateFilter.lte
        : filters.dateTo;
  }

  if (Object.keys(dateFilter).length > 0) {
    andConditions.push({ eventDate: dateFilter });
  }

  if (filters.q) {
    andConditions.push({
      OR: [
        { name: { contains: filters.q } },
        { venue: { contains: filters.q } },
        { category: { contains: filters.q } },
      ],
    });
  }

  if (filters.name) {
    andConditions.push({ name: { contains: filters.name } });
  }

  if (filters.venue) {
    andConditions.push({ venue: { contains: filters.venue } });
  }

  if (filters.category) {
    andConditions.push({ category: { equals: filters.category } });
  }

  if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
    const priceFilter = {};
    if (filters.minPrice !== undefined) {
      priceFilter.gte = filters.minPrice.toFixed(2);
    }
    if (filters.maxPrice !== undefined) {
      priceFilter.lte = filters.maxPrice.toFixed(2);
    }
    andConditions.push({ ticketPrice: priceFilter });
  }

  return andConditions.length > 0 ? { AND: andConditions } : {};
}

async function queryEvents(query, { requesterRole = null } = {}) {
  if (query.includePast && requesterRole !== 'ADMIN') {
    throw new AppError(
      'You do not have permission to view past events.',
      403,
      'FORBIDDEN'
    );
  }

  const { page = 1, limit = 10, sortBy = 'eventDate', sortOrder = 'asc' } = query;
  const skip = (page - 1) * limit;
  const where = buildEventWhereClause(query);
  const orderBy = buildEventOrderBy(sortBy, sortOrder);

  const { events, total } = await eventsRepository.findManyWithCount({
    where,
    orderBy,
    skip,
    take: limit,
  });

  return {
    events: events.map(toPublicEventDto),
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

async function getEventById(id) {
  const event = await eventsRepository.findById(id);
  if (!event) {
    throw new AppError('Event not found.', 404, 'EVENT_NOT_FOUND');
  }
  return { event: toPublicEventDto(event) };
}

async function updateEvent(id, payload) {
  return eventsRepository.runInTransaction(async (tx) => {
    const existing = await eventsRepository.lockEventByIdForUpdate(tx, id);
    if (!existing) {
      throw new AppError('Event not found.', 404, 'EVENT_NOT_FOUND');
    }

    const existingDate =
      existing.eventDate instanceof Date
        ? existing.eventDate
        : new Date(existing.eventDate);

    if (
      payload.eventDate !== undefined &&
      payload.eventDate.getTime() !== existingDate.getTime() &&
      payload.eventDate.getTime() <= Date.now()
    ) {
      throw new AppError(
        'Event date and time must be in the future.',
        400,
        'PAST_EVENT_DATE'
      );
    }

    if (payload.eventCode && payload.eventCode !== existing.eventCode) {
      const duplicate = await eventsRepository.findByEventCode(
        payload.eventCode,
        tx
      );
      if (duplicate && duplicate.id !== id) {
        throw new AppError(
          'An event with this event code already exists.',
          409,
          'EVENT_CODE_ALREADY_EXISTS'
        );
      }
    }

    const totalSeats = Number(existing.totalSeats);
    const availableSeats = Number(existing.availableSeats);
    const bookedSeats = totalSeats - availableSeats;

    const nextTotalSeats =
      payload.totalSeats !== undefined ? payload.totalSeats : totalSeats;
    const nextAvailableSeats =
      payload.totalSeats !== undefined
        ? nextTotalSeats - bookedSeats
        : availableSeats;

    if (nextAvailableSeats < 0) {
      throw new AppError(
        `Total seats cannot be reduced below the ${bookedSeats} already booked seats.`,
        400,
        'INVALID_SEAT_CONFIGURATION'
      );
    }

    const updateData = {
      ...(payload.eventCode !== undefined ? { eventCode: payload.eventCode } : {}),
      ...(payload.name !== undefined ? { name: payload.name } : {}),
      ...(payload.description !== undefined
        ? { description: payload.description }
        : {}),
      ...(payload.venue !== undefined ? { venue: payload.venue } : {}),
      ...(payload.category !== undefined ? { category: payload.category } : {}),
      ...(payload.eventDate !== undefined ? { eventDate: payload.eventDate } : {}),
      ...(payload.ticketPrice !== undefined
        ? { ticketPrice: payload.ticketPrice.toFixed(2) }
        : {}),
      ...(payload.totalSeats !== undefined
        ? {
            totalSeats: nextTotalSeats,
            availableSeats: nextAvailableSeats,
          }
        : {}),
    };

    try {
      const updated = await eventsRepository.updateEventById(id, updateData, tx);
      return { event: toAdminEventDto(updated) };
    } catch (error) {
      if (error && error.code === 'P2002') {
        throw new AppError(
          'An event with this event code already exists.',
          409,
          'EVENT_CODE_ALREADY_EXISTS'
        );
      }
      throw error;
    }
  });
}

async function deleteEvent(id) {
  const existing = await eventsRepository.findById(id);
  if (!existing) {
    throw new AppError('Event not found.', 404, 'EVENT_NOT_FOUND');
  }

  const bookingCount = await eventsRepository.countBookingsByEventId(id);
  if (bookingCount > 0) {
    throw new AppError(
      'Cannot delete an event with existing booking records.',
      409,
      'EVENT_HAS_BOOKINGS'
    );
  }

  try {
    await eventsRepository.deleteEventById(id);
    return null;
  } catch (error) {
    if (error && error.code === 'P2003') {
      throw new AppError(
        'Cannot delete an event with existing booking records.',
        409,
        'EVENT_HAS_BOOKINGS'
      );
    }
    throw error;
  }
}

const MAX_INT_32 = 2147483647;

async function addSeats(id, seats) {
  return eventsRepository.runInTransaction(async (tx) => {
    const existing = await eventsRepository.lockEventByIdForUpdate(tx, id);
    if (!existing) {
      throw new AppError('Event not found.', 404, 'EVENT_NOT_FOUND');
    }

    const currentTotal = Number(existing.totalSeats);
    const currentAvailable = Number(existing.availableSeats);
    const nextTotalSeats = currentTotal + seats;
    const nextAvailableSeats = currentAvailable + seats;

    if (nextTotalSeats > MAX_INT_32 || nextAvailableSeats > MAX_INT_32) {
      throw new AppError(
        'Requested seat addition exceeds maximum supported capacity.',
        400,
        'INVALID_SEAT_CONFIGURATION'
      );
    }

    const updated = await eventsRepository.updateEventById(
      id,
      {
        totalSeats: nextTotalSeats,
        availableSeats: nextAvailableSeats,
      },
      tx
    );

    return { event: toAdminEventDto(updated) };
  });
}

module.exports = {
  toPublicEventDto,
  toAdminEventDto,
  createEvent,
  listEvents: queryEvents,
  searchEvents: queryEvents,
  getEventById,
  updateEvent,
  addSeats,
  deleteEvent,
};
