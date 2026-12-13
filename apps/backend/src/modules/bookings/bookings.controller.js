const { asyncHandler } = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/apiResponse');
const bookingsService = require('./bookings.service');

const bookEvent = asyncHandler(async (req, res) => {
  const result = await bookingsService.bookTickets(
    req.params.id,
    req.user.id,
    req.body.tickets
  );

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Booking confirmed successfully.',
    data: result,
  });
});

const getMyBookings = asyncHandler(async (req, res) => {
  const { bookings, meta } = await bookingsService.getMyBookings(
    req.user.id,
    req.query
  );

  return sendSuccess(res, {
    statusCode: 200,
    data: { bookings },
    meta,
  });
});

const cancelBooking = asyncHandler(async (req, res) => {
  const result = await bookingsService.cancelBooking(req.params.id, req.user.id);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Booking cancelled successfully.',
    data: result,
  });
});

module.exports = {
  bookEvent,
  getMyBookings,
  cancelBooking,
};
