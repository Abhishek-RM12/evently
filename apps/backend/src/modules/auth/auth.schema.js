const { z } = require('zod');

const passwordPolicySchema = z
  .string({ required_error: 'Password is required.' })
  .min(8, 'Password must be at least 8 characters long.')
  .max(72, 'Password must not exceed 72 characters.')
  .regex(/[A-Z]/, 'Password must include at least one uppercase letter.')
  .regex(/[a-z]/, 'Password must include at least one lowercase letter.')
  .regex(/\d/, 'Password must include at least one number.');

const normalizedEmailSchema = z
  .string({ required_error: 'Email is required.' })
  .trim()
  .min(1, 'Email is required.')
  .max(255, 'Email must not exceed 255 characters.')
  .email('Please provide a valid email address.')
  .transform((value) => value.toLowerCase());

const registerSchema = z.object({
  name: z
    .string({ required_error: 'Name is required.' })
    .trim()
    .min(2, 'Name must be at least 2 characters long.')
    .max(120, 'Name must not exceed 120 characters.'),
  email: normalizedEmailSchema,
  password: passwordPolicySchema,
});

const loginSchema = z.object({
  email: normalizedEmailSchema,
  password: z
    .string({ required_error: 'Password is required.' })
    .min(1, 'Password is required.')
    .max(72, 'Password must not exceed 72 characters.'),
});

module.exports = {
  passwordPolicySchema,
  normalizedEmailSchema,
  registerSchema,
  loginSchema,
};
