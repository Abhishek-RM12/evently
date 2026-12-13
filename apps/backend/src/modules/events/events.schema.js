const { z } = require('zod');

const MAX_INT_32 = 2147483647;

const eventDateSchema = z
  .union([z.string().min(1), z.date()])
  .transform((value, ctx) => {
    const parsed = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(parsed.getTime())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Please provide a valid event date and time.',
      });
      return z.NEVER;
    }
    return parsed;
  });

const baseEventFields = {
  eventCode: z
    .string({ required_error: 'Event code is required.' })
    .trim()
    .min(2, 'Event code must be at least 2 characters.')
    .max(64, 'Event code must not exceed 64 characters.')
    .transform((value) => value.toUpperCase()),
  name: z
    .string({ required_error: 'Event name is required.' })
    .trim()
    .min(2, 'Event name must be at least 2 characters.')
    .max(200, 'Event name must not exceed 200 characters.'),
  description: z
    .string()
    .trim()
    .max(5000, 'Description must not exceed 5000 characters.')
    .optional()
    .nullable(),
  venue: z
    .string({ required_error: 'Venue is required.' })
    .trim()
    .min(2, 'Venue must be at least 2 characters.')
    .max(200, 'Venue must not exceed 200 characters.'),
  category: z
    .string({ required_error: 'Category is required.' })
    .trim()
    .min(2, 'Category must be at least 2 characters.')
    .max(100, 'Category must not exceed 100 characters.'),
  eventDate: eventDateSchema,
  ticketPrice: z
    .number({ required_error: 'Ticket price is required.' })
    .finite('Ticket price must be a valid number.')
    .min(0, 'Ticket price cannot be negative.')
    .max(99999999.99, 'Ticket price exceeds supported range.')
    .refine(
      (value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6,
      'Ticket price cannot have more than two decimal places.'
    ),
  totalSeats: z
    .number({ required_error: 'Total seats is required.' })
    .int('Total seats must be a whole number.')
    .min(1, 'Total seats must be at least 1.')
    .max(MAX_INT_32, 'Total seats must not exceed 2,147,483,647.'),
  availableSeats: z
    .number()
    .int('Available seats must be a whole number.')
    .min(0, 'Available seats cannot be negative.')
    .max(MAX_INT_32, 'Available seats must not exceed 2,147,483,647.')
    .optional(),
};

const createEventSchema = z
  .object(baseEventFields)
  .refine(
    (data) =>
      data.availableSeats === undefined || data.availableSeats <= data.totalSeats,
    {
      message: 'Available seats cannot exceed total seats.',
      path: ['availableSeats'],
    }
  );

const updateEventSchema = z
  .object({
    eventCode: baseEventFields.eventCode.optional(),
    name: baseEventFields.name.optional(),
    description: baseEventFields.description,
    venue: baseEventFields.venue.optional(),
    category: baseEventFields.category.optional(),
    eventDate: baseEventFields.eventDate.optional(),
    ticketPrice: baseEventFields.ticketPrice.optional(),
    totalSeats: baseEventFields.totalSeats.optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one event field must be provided for update.',
  });

const booleanFlagSchema = z
  .enum(['true', 'false'])
  .optional()
  .transform((value) => value === 'true');

const eventIdParamSchema = z.object({
  id: z.string().uuid('Invalid event ID format.'),
});

const listEventsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  includePast: booleanFlagSchema,
  sortBy: z.enum(['eventDate', 'ticketPrice', 'name', 'createdAt']).default('eventDate'),
  sortOrder: z.enum(['asc', 'desc']).default('asc'),
});

const optionalDateFilterSchema = z
  .string()
  .trim()
  .min(1)
  .optional()
  .transform((value, ctx) => {
    if (!value) return undefined;
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Invalid date filter.',
      });
      return z.NEVER;
    }
    return parsed;
  });

const searchEventsQuerySchema = listEventsQuerySchema
  .extend({
    q: z.string().trim().max(200).optional(),
    name: z.string().trim().max(200).optional(),
    venue: z.string().trim().max(200).optional(),
    category: z.string().trim().max(100).optional(),
    date: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date filter must use YYYY-MM-DD format.')
      .optional(),
    dateFrom: optionalDateFilterSchema,
    dateTo: optionalDateFilterSchema,
    minPrice: z.coerce.number().finite().min(0).optional(),
    maxPrice: z.coerce.number().finite().min(0).optional(),
  })
  .refine(
    (data) =>
      data.minPrice === undefined ||
      data.maxPrice === undefined ||
      data.minPrice <= data.maxPrice,
    {
      message: 'minPrice cannot exceed maxPrice.',
      path: ['minPrice'],
    }
  )
  .refine(
    (data) =>
      data.dateFrom === undefined ||
      data.dateTo === undefined ||
      data.dateFrom <= data.dateTo,
    {
      message: 'dateFrom cannot be after dateTo.',
      path: ['dateFrom'],
    }
  );

const addSeatsSchema = z
  .object({
    seats: z
      .number({ required_error: 'Seat count is required.' })
      .int('Seats must be a whole number.')
      .min(1, 'Seats to add must be at least 1.')
      .max(1000000, 'Seats to add exceeds supported limit.'),
  })
  .strict();

module.exports = {
  eventDateSchema,
  createEventSchema,
  updateEventSchema,
  addSeatsSchema,
  eventIdParamSchema,
  listEventsQuerySchema,
  searchEventsQuerySchema,
};
