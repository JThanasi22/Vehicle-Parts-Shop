import { describe, expect, it } from '@jest/globals';
import { AppError } from '../../types/index.js';
import { assertOrderStatusTransition, canTransitionOrderStatus } from './statusWorkflow.js';

describe('order status workflow', () => {
  it('allows forward workflow and cancel', () => {
    expect(canTransitionOrderStatus('CREATED', 'PAID')).toBe(true);
    expect(canTransitionOrderStatus('CREATED', 'CANCELLED')).toBe(true);
    expect(canTransitionOrderStatus('PAID', 'PREPARING')).toBe(true);
    expect(canTransitionOrderStatus('PREPARING', 'SHIPPED')).toBe(true);
    expect(canTransitionOrderStatus('SHIPPED', 'DELIVERED')).toBe(true);
  });

  it('rejects invalid jumps', () => {
    expect(canTransitionOrderStatus('CREATED', 'SHIPPED')).toBe(false);
    expect(canTransitionOrderStatus('CREATED', 'DELIVERED')).toBe(false);
    expect(canTransitionOrderStatus('DELIVERED', 'PAID')).toBe(false);
    expect(canTransitionOrderStatus('CANCELLED', 'PAID')).toBe(false);
    expect(canTransitionOrderStatus('PAID', 'CREATED')).toBe(false);
  });

  it('throws on invalid transition', () => {
    try {
      assertOrderStatusTransition('CREATED', 'SHIPPED');
      expect(true).toBe(false);
    } catch (err) {
      expect(err).toBeInstanceOf(AppError);
      expect((err as AppError).code).toBe('INVALID_STATUS_TRANSITION');
    }
  });
});
