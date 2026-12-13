const { asyncHandler } = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/apiResponse');
const eventsService = require('./events.service');

const createEvent = asyncHandler(async (req, res) => {
  const result = await eventsService.createEvent(req.body, req.user.id);

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Event created successfully.',
    data: result,
  });
});

const listEvents = asyncHandler(async (req, res) => {
  const { events, meta } = await eventsService.listEvents(req.query, {
    requesterRole: req.user?.role || null,
  });

  return sendSuccess(res, {
    statusCode: 200,
    data: { events },
    meta,
  });
});

const searchEvents = asyncHandler(async (req, res) => {
  const { events, meta } = await eventsService.searchEvents(req.query, {
    requesterRole: req.user?.role || null,
  });

  return sendSuccess(res, {
    statusCode: 200,
    data: { events },
    meta,
  });
});

const getEventById = asyncHandler(async (req, res) => {
  const result = await eventsService.getEventById(req.params.id);

  return sendSuccess(res, {
    statusCode: 200,
    data: result,
  });
});

const updateEvent = asyncHandler(async (req, res) => {
  const result = await eventsService.updateEvent(req.params.id, req.body);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Event updated successfully.',
    data: result,
  });
});

const deleteEvent = asyncHandler(async (req, res) => {
  await eventsService.deleteEvent(req.params.id);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Event deleted successfully.',
    data: null,
  });
});

const addSeats = asyncHandler(async (req, res) => {
  const result = await eventsService.addSeats(req.params.id, req.body.seats);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Seats added successfully.',
    data: result,
  });
});

module.exports = {
  createEvent,
  listEvents,
  searchEvents,
  getEventById,
  updateEvent,
  addSeats,
  deleteEvent,
};
