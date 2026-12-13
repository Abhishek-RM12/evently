const { prisma } = require('../../config/prisma');

const SAFE_USER_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  createdAt: true,
  updatedAt: true,
};

async function findUserByEmail(email) {
  return prisma.user.findUnique({
    where: { email },
  });
}

async function findSafeUserById(id) {
  return prisma.user.findUnique({
    where: { id },
    select: SAFE_USER_SELECT,
  });
}

async function createUser({ name, email, passwordHash, role = 'MEMBER' }) {
  return prisma.user.create({
    data: {
      name,
      email,
      passwordHash,
      role,
    },
    select: SAFE_USER_SELECT,
  });
}

module.exports = {
  SAFE_USER_SELECT,
  findUserByEmail,
  findSafeUserById,
  createUser,
};
