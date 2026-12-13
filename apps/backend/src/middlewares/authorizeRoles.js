const { AppError } = require('../utils/AppError');

const VALID_ROLES = new Set(['MEMBER', 'ADMIN']);

/**
 * Enforces role-based access control on authenticated routes.
 * @param {...('MEMBER'|'ADMIN')} allowedRoles
 */
function authorizeRoles(...allowedRoles) {
  return function roleAuthorizationMiddleware(req, _res, next) {
    if (!req.user) {
      return next(
        new AppError('Authentication required.', 401, 'AUTHENTICATION_REQUIRED')
      );
    }

    if (
      !req.user.role ||
      !VALID_ROLES.has(req.user.role) ||
      !allowedRoles.includes(req.user.role)
    ) {
      return next(
        new AppError(
          'You do not have permission to access this resource.',
          403,
          'FORBIDDEN'
        )
      );
    }

    return next();
  };
}

module.exports = {
  authorizeRoles,
  VALID_ROLES,
};
