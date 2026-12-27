'use strict';

/**
 * Abstract OOP contract for feature route modules mounted by Express bootstrap.
 * @abstract
 */
class RouteModule {
  constructor() {
    if (new.target === RouteModule) {
      throw new TypeError('Cannot instantiate abstract class RouteModule directly');
    }
  }

  /**
   * Mounts this module's Express routes onto the given router.
   * @abstract
   * @param {import('express').Router} _router
   * @param {object} _deps
   */
  mount(_router, _deps) {
    throw new Error(`${this.constructor.name}.mount(router, deps) must be implemented`);
  }
}

module.exports = RouteModule;
