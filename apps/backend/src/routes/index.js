const express = require('express');
const authRoutes = require('../modules/auth/auth.routes');
const eventsRoutes = require('../modules/events/events.routes');
const bookingsRoutes = require('../modules/bookings/bookings.routes');

const apiRouter = express.Router();

apiRouter.use('/auth', authRoutes);
apiRouter.use('/events', eventsRoutes);
apiRouter.use('/bookings', bookingsRoutes);

module.exports = { apiRouter };
