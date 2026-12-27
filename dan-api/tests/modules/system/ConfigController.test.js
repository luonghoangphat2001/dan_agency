'use strict';

const ConfigController = require('@modules/system/controllers/ConfigController');

describe('ConfigController', () => {
  let mockConfigRepo;
  let controller;

  beforeEach(() => {
    mockConfigRepo = {
      get: jest.fn((k) => {
        if (k === 'active_model') {
          return 'gemini';
        }
        if (k === 'log_retention_days') {
          return '30';
        }
        return '';
      }),
      set: jest.fn().mockResolvedValue(true),
    };
    controller = new ConfigController(mockConfigRepo);
  });

  test('get returns log_retention_days, active_model, and dynamic metadata', () => {
    const res = {
      json: jest.fn(),
    };
    controller.get({}, res);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        active_model: 'gemini',
        log_retention_days: 30,
        platforms: expect.any(Array),
        additionalProviders: expect.any(Array),
        promptFields: expect.any(Array),
        agents: expect.any(Array),
      })
    );
  });

  test('getMeta returns schema and UI metadata', () => {
    const res = {
      json: jest.fn(),
    };
    controller.getMeta({}, res);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        platforms: expect.any(Array),
        additionalProviders: expect.any(Array),
        promptFields: expect.any(Array),
        agents: expect.any(Array),
        ai_providers: expect.any(Array),
      })
    );
  });

  test('update saves log_retention_days and other configs', async () => {
    const req = {
      body: {
        active_model: 'claude',
        log_retention_days: 7,
      },
    };
    const res = {
      json: jest.fn(),
    };
    await controller.update(req, res);
    expect(mockConfigRepo.set).toHaveBeenCalledWith('active_model', 'claude');
    expect(mockConfigRepo.set).toHaveBeenCalledWith('log_retention_days', '7');
    expect(res.json).toHaveBeenCalledWith({
      ok: true,
    });
  });
});
