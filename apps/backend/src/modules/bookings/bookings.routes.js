const express = require('express');
const { authenticate } = require('../../middlewares/authenticate');
const { authorizeRoles } = require('../../middlewares/authorizeRoles');
const { validateRequest } = require('../../middlewares/validate');
const {
  bookingIdParamSchema,
  listMyBookingsQuerySchema,
} = require('./bookings.schema');
const bookingsController = require('./bookings.controller');

const router = express.Router();

router.get(
  '/me',
  authenticate,
  authorizeRoles('MEMBER'),
  validateRequest({ query: listMyBookingsQuerySchema }),
  bookingsController.getMyBookings
);

router.post(
  '/:id/cancel',
  authenticate,
  validateRequest({ params: bookingIdParamSchema }),
  bookingsController.cancelBooking
);

module.exports = router;
