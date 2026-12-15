import { BadRequestException } from '@nestjs/common';
import { CreateOrderHandler } from './create-order.handler';
import { CreateOrderCommand } from '../command/create-order.command';
import { CourseStatus } from '@/modules/courses/domain/enum/course-status.enum';

describe('CreateOrderHandler pricing', () => {
  const orders = { create: jest.fn() };
  const manager = { query: jest.fn().mockResolvedValue([]) };
  const checkout = { run: (work) => work(manager), once: (_m, _o, _u, _k, _p, work) => work() };
  const coupons = { validate: jest.fn(), recordUsage: jest.fn() };
  const courses = { find: jest.fn() };
  const handler = new CreateOrderHandler(orders as never, coupons as never, courses as never, checkout as never);

  beforeEach(() => {
    jest.resetAllMocks();
    manager.query.mockResolvedValue([]);
    courses.find.mockResolvedValue([{ id: '12', instructorId: '9', price: '250000.00', status: CourseStatus.PUBLISHED }]);
    orders.create.mockImplementation(async (order) => ({ ...order, id: 4 }));
  });

  it('uses the stored course price and owner even if the request contains forged values', async () => {
    const command = new CreateOrderCommand({ userId: 1, items: [{ courseId: 12, instructorId: 99, unitPrice: 0, finalPrice: 0 } as never] });
    await handler.execute(command);
    expect(orders.create).toHaveBeenCalledWith(expect.objectContaining({ subtotal: 250000, total: 250000 }), [
      { courseId: 12, instructorId: 9, unitPrice: 250000, finalPrice: 250000 },
    ]);
    expect(manager.query.mock.calls.some(([sql]) => sql.includes('INSERT INTO enrollments'))).toBe(false);
  });

  it('calculates a 100 percent coupon on the trusted price', async () => {
    coupons.validate.mockResolvedValue({ coupon: { id: 1, code: 'FREE' }, discountAmount: 250000 });
    await handler.execute(new CreateOrderCommand({ userId: 1, couponId: 1, items: [{ courseId: 12 }] }));
    expect(coupons.validate).toHaveBeenCalledWith(expect.objectContaining({ amount: 250000 }));
    expect(orders.create).toHaveBeenCalledWith(expect.objectContaining({ subtotal: 250000, total: 0 }), expect.any(Array));
    expect(manager.query.mock.calls.filter(([sql]) => sql.includes('INSERT INTO enrollments'))).toHaveLength(1);
  });

  it('rejects an unpublished course and duplicate items', async () => {
    courses.find.mockResolvedValue([{ id: '12', instructorId: '9', price: '0', status: CourseStatus.DRAFT }]);
    await expect(handler.execute(new CreateOrderCommand({ userId: 1, items: [{ courseId: 12 }] }))).rejects.toBeInstanceOf(BadRequestException);
    await expect(handler.execute(new CreateOrderCommand({ userId: 1, items: [{ courseId: 12 }, { courseId: 12 }] }))).rejects.toBeInstanceOf(BadRequestException);
    expect(orders.create).not.toHaveBeenCalled();
  });
});
