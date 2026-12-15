import { OrderMapper } from './order.mapper';
import { OrderStatus } from '@/modules/orders/domain/enum/order-status.enum';

describe('OrderMapper', () => {
  it('normalizes a varchar status returned by the database', () => {
    const order = OrderMapper.toDomain({
      id: '1', userId: '2', couponId: null, orderCode: 'test',
      subtotal: '800000.00', discountAmount: '0', total: '800000.00',
      currency: 'VND', status: '1', items: [],
    } as any);
    expect(order.status).toBe(OrderStatus.PENDING);
    expect(order.total).toBe(800000);
  });
});
