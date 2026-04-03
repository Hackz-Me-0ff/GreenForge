'use strict';
const logger = require('./logger');

/**
 * Higher-order function to remove boilerplate from Express routes.
 * Logs structured errors and returns standard status codes.
 */
module.exports = function asyncHandler(fn) {
  return function(req, res, next) {
    Promise.resolve(fn(req, res, next)).catch(err => {
      const meta = {
        path: req.originalUrl,
        method: req.method,
        userId: req.user?.id || 'anonymous',
        error: err.message
      };
      
      logger.error(meta, 'Unhandled route error');
      
      // Standard response for client
      res.status(err.status || 500).json({
        error: err.message || 'Internal Server Error',
        requestId: Date.now().toString(36)
      });
    });
  };
};
