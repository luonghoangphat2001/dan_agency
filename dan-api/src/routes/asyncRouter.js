'use strict';

const { Router } = require('express');

const HTTP_METHODS = ['get', 'post', 'put', 'patch', 'delete'];

/**
 * Express 4 ignores the promise of an async handler, so an error in it ends up as an
 * unhandledRejection, which stops the whole process. This router hands it to the error middleware.
 * @returns {import('express').Router}
 */
function createAsyncRouter() {
  const router = Router();
  for (const method of HTTP_METHODS) {
    const register = router[method].bind(router);
    router[method] = (path, ...handlers) => register(path, ...handlers.map(forwardRejection));
  }
  return router;
}

function forwardRejection(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

module.exports = createAsyncRouter;
