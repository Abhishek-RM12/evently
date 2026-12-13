const bcrypt = require('bcryptjs');
const { env } = require('../../config/env');
const { AppError } = require('../../utils/AppError');
const { signAuthToken } = require('../../utils/jwt');
const { generateCsrfToken } = require('../../utils/authCookies');
const authRepository = require('./auth.repository');

// Valid pre-computed bcrypt hash used when email is not found to avoid timing differences
const DUMMY_BCRYPT_HASH =
  '$2b$10$CwTycUXWue0Thq9StjUM0uJ8iY9u2E3k6V1qJ0J6r7Q9pQ8nJ6x7u';

function toSafeUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

async function registerUser({ name, email, password }) {
  const normalizedEmail = email.trim().toLowerCase();
  const existingUser = await authRepository.findUserByEmail(normalizedEmail);

  if (existingUser) {
    throw new AppError(
      'An account with this email address already exists.',
      409,
      'EMAIL_ALREADY_EXISTS'
    );
  }

  const passwordHash = await bcrypt.hash(password, env.BCRYPT_SALT_ROUNDS);

  try {
    const user = await authRepository.createUser({
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      role: 'MEMBER',
    });

    return { user };
  } catch (error) {
    if (error && error.code === 'P2002') {
      throw new AppError(
        'An account with this email address already exists.',
        409,
        'EMAIL_ALREADY_EXISTS'
      );
    }
    throw error;
  }
}

async function loginUser({ email, password }) {
  const normalizedEmail = email.trim().toLowerCase();
  const user = await authRepository.findUserByEmail(normalizedEmail);

  const hashToCompare = user ? user.passwordHash : DUMMY_BCRYPT_HASH;
  const isPasswordValid = await bcrypt.compare(password, hashToCompare);

  if (!user || !isPasswordValid) {
    throw new AppError(
      'Invalid email or password.',
      401,
      'INVALID_CREDENTIALS'
    );
  }

  const token = signAuthToken({ userId: user.id, role: user.role });
  const csrfToken = generateCsrfToken();

  return {
    user: toSafeUser(user),
    token,
    csrfToken,
  };
}

module.exports = {
  registerUser,
  loginUser,
  toSafeUser,
};
