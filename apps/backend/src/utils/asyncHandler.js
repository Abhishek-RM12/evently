/**
 * Wraps async Express handlers and forwards rejections to the centralized error middleware.
 * @param {Function} fn
 */
function asyncHandler(fn) {
  return function wrappedHandler(req, res, next) {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

module.exports = { asyncHandler };
