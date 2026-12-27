'use strict';

/**
 * Abstract OOP contract for persistence repositories across all feature modules.
 * @abstract
 */
class DataRepository {
  /** @type {import('@shared/database/Database')} */
  _db;

  /**
   * @param {import('@shared/database/Database')} db
   */
  constructor(db) {
    if (new.target === DataRepository) {
      throw new TypeError('Cannot instantiate abstract class DataRepository directly');
    }
    this._db = db;
  }
}

module.exports = DataRepository;
