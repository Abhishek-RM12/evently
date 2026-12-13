const { z } = require('zod');

const bookTicketsSchema = z
  .object({
    tickets: z
      .number({ required_error: 'Ticket quantity is required.' })
      .int('Ticket quantity must be a whole number.')
      .min(1, 'Ticket quantity must be at least 1.')
      .max(100000, 'Ticket quantity exceeds supported maximum.'),
  })
  .strict();

const bookingIdParamSchema = z.object({
  id: z.string().uuid('Invalid booking ID format.'),
});

const listMyBookingsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  status: z.enum(['CONFIRMED', 'CANCELLED']).optional(),
});

module.exports = {
  bookTicketsSchema,
  bookingIdParamSchema,
  listMyBookingsQuerySchema,
};
