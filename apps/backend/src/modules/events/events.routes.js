const express = require('express');
const { authenticate, optionalAuthenticate } = require('../../middlewares/authenticate');
const { authorizeRoles } = require('../../middlewares/authorizeRoles');
const { validateRequest } = require('../../middlewares/validate');
const {
  createEventSchema,
  updateEventSchema,
  addSeatsSchema,
  eventIdParamSchema,
  listEventsQuerySchema,
  searchEventsQuerySchema,
} = require('./events.schema');
const eventsController = require('./events.controller');
const { bookTicketsSchema } = require('../bookings/bookings.schema');
const bookingsController = require('../bookings/bookings.controller');

const router = express.Router();

router.get(
  '/',
  optionalAuthenticate,
  validateRequest({ query: listEventsQuerySchema }),
  eventsController.listEvents
);

router.get(
  '/search',
  optionalAuthenticate,
  validateRequest({ query: searchEventsQuerySchema }),
  eventsController.searchEvents
);

router.get(
  '/:id',
  validateRequest({ params: eventIdParamSchema }),
  eventsController.getEventById
);

router.post(
  '/',
  authenticate,
  authorizeRoles('ADMIN'),
  validateRequest({ body: createEventSchema }),
  eventsController.createEvent
);

router.put(
  '/:id',
  authenticate,
  authorizeRoles('ADMIN'),
  validateRequest({ params: eventIdParamSchema, body: updateEventSchema }),
  eventsController.updateEvent
);

router.post(
  '/:id/add-seats',
  authenticate,
  authorizeRoles('ADMIN'),
  validateRequest({ params: eventIdParamSchema, body: addSeatsSchema }),
  eventsController.addSeats
);

router.post(
  '/:id/book',
  authenticate,
  authorizeRoles('MEMBER'),
  validateRequest({ params: eventIdParamSchema, body: bookTicketsSchema }),
  bookingsController.bookEvent
);

router.delete(
  '/:id',
  authenticate,
  authorizeRoles('ADMIN'),
  validateRequest({ params: eventIdParamSchema }),
  eventsController.deleteEvent
);

module.exports = router;
