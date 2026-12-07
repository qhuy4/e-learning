import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject, BadRequestException, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';

import { CreateOrderCommand } from '@/modules/orders/application/command/create-order.command';
import { Order } from '@/modules/orders/domain/entity/order.entity';
import {
  ORDER_REPOSITORY,
  IOrderRepository,
} from '@/modules/orders/domain/repository/order.repository';
import { OrderStatus } from '@/modules/orders/domain/enum/order-status.enum';
import { CourseOrmEntity } from '@/modules/courses/infrastructure/entity/course.orm-entity';
import { CourseStatus } from '@/modules/courses/domain/enum/course-status.enum';
import { assertCoursePrice } from '@/common/pricing/vnd-pricing';

import { grantCheckoutEnrollment } from '@/modules/enrollments/infrastructure/repository/checkout-enrollment';
import { CouponRedemptionService } from '@/modules/coupons/application/coupon-redemption.service';
import { Coupon } from '@/modules/coupons/domain/entity/coupon.entity';
import { randomUUID } from 'node:crypto';
import { EntityManager } from 'typeorm';
import { CheckoutTransaction, checkoutRepository } from '@/common/database/checkout-transaction';

@CommandHandler(CreateOrderCommand)
export class CreateOrderHandler implements ICommandHandler<CreateOrderCommand> {
  private readonly logger = new Logger(CreateOrderHandler.name);

  constructor(
    @Inject(ORDER_REPOSITORY)
    private readonly orderRepository: IOrderRepository,

    private readonly couponRedemption: CouponRedemptionService,

    @InjectRepository(CourseOrmEntity)
    private readonly courseRepo: Repository<CourseOrmEntity>,
    private readonly checkout: CheckoutTransaction,
  ) {}

  async execute(command: CreateOrderCommand) {
    const { userId, couponId, items, idempotencyKey } = command.data;
    return this.checkout.run((manager) => this.checkout.once(
      manager, 'order', userId, idempotencyKey,
      [couponId ?? null, items?.map((item) => item.courseId)],
      async () => {
        const { user: _user, ...order } = await this.create(command, manager);
        return order;
      },
    ));
  }

  private async create(command: CreateOrderCommand, manager: EntityManager) {
    const { userId, couponId, items } = command.data;

    if (!items || !items.length) {
      throw new BadRequestException('Order must have at least one item');
    }

    const courseIds = items.map((i) => i.courseId);
    const uniqueIds = new Set(courseIds);
    if (uniqueIds.size !== courseIds.length) {
      throw new BadRequestException('Duplicate courses in order');
    }
    await manager.query('SELECT id FROM users WHERE id=$1 FOR NO KEY UPDATE', [userId]);
    const [enrolled] = await manager.query(
      'SELECT id FROM enrollments WHERE user_id=$1 AND course_id=ANY($2::bigint[]) AND status IN (1,2) AND deleted_at IS NULL LIMIT 1',
      [userId, courseIds],
    );
    if (enrolled) throw new BadRequestException('Bạn đã ghi danh một khóa học trong đơn.');

    // Chỉ bán version đang xuất bản; bản đã lưu trữ hoặc đã xóa không mua mới được
    const courses = await checkoutRepository(this.courseRepo).find({
      where: { id: In(courseIds.map(String)) },
    });
    if (
      courses.length !== courseIds.length ||
      courses.some((c) => c.status !== CourseStatus.PUBLISHED)
    ) {
      throw new BadRequestException(
        'Một số khóa học không còn khả dụng để mua.',
      );
    }

    for (const course of courses) assertCoursePrice(Number(course.price));

    const [pending] = await manager.query(
      `SELECT o.id FROM orders o JOIN order_items oi ON oi.order_id=o.id
       WHERE o.user_id=$1 AND o.status='1' AND o.coupon_id IS NOT DISTINCT FROM $2::bigint
       GROUP BY o.id HAVING array_agg(oi.course_id ORDER BY oi.id)=$3::bigint[]
       ORDER BY o.id DESC LIMIT 1`,
      [userId, couponId ?? null, courseIds],
    );
    if (pending) {
      const existing = await this.orderRepository.findById(Number(pending.id));
      if (existing) return existing;
    }

    const coursesById = new Map(courses.map((course) => [Number(course.id), course]));
    let orderItems = items.map((item) => {
      const course = coursesById.get(Number(item.courseId));
      if (!course) throw new BadRequestException('Không tìm thấy khóa học.');
      const price = Number(course.price);
      const instructorId = Number(course.instructorId);
      if (!Number.isFinite(price) || price < 0 || !Number.isSafeInteger(instructorId) || instructorId <= 0) {
        throw new BadRequestException('Thông tin giá khóa học không hợp lệ.');
      }
      return { courseId: Number(course.id), instructorId, unitPrice: price, finalPrice: price };
    });

    // Khi có mã giảm giá: server tự kiểm tra điều kiện và tự tính lại số tiền
    // giảm trên subtotal thực tế (không tin finalPrice gửi từ client).
    let coupon: Coupon | null = null;
    if (couponId) {
      await manager.query('SELECT id FROM coupons WHERE id = $1 FOR UPDATE', [couponId]);
      // Coupon được áp dụng cho khóa đầu tiên; không tính giảm dựa trên giá của khóa khác.
      const subtotal = orderItems[0].unitPrice;
      const validation = await this.couponRedemption.validate({
        userId,
        couponId,
        courseId: orderItems[0].courseId,
        amount: subtotal,
      });
      coupon = validation.coupon;

      // Áp giảm giá vào item đầu tiên (client hiện chỉ tạo đơn 1 khóa học).
      orderItems = orderItems.map((item, idx) =>
        idx === 0
          ? {
              ...item,
              finalPrice: Math.max(0, item.unitPrice - validation.discountAmount),
            }
          : item,
      );
      this.logger.log(
        `Coupon ${coupon.code} applied: -${validation.discountAmount} (item ${orderItems[0].unitPrice} -> ${orderItems[0].finalPrice})`,
      );
    }

    const subtotal = orderItems.reduce((sum, i) => sum + i.unitPrice, 0);
    const total = orderItems.reduce((sum, i) => sum + i.finalPrice, 0);
    const discountAmount = subtotal - total;

    const orderCode = `ODD${randomUUID().replace(/-/g, '')}`;
    const isFree = total === 0;

    const order = Order.create({
      userId,
      couponId,
      orderCode,
      subtotal,
      discountAmount,
      total,
      status: isFree ? OrderStatus.PAID : OrderStatus.PENDING,
    });

    const created = await this.orderRepository.create(order, orderItems);

    if (coupon && created.id != null) {
      await this.couponRedemption.recordUsage(
        coupon,
        userId,
        Number(created.id),
        discountAmount,
        manager,
      );
      this.logger.log(
        `Coupon usage recorded: code ${coupon.code}, order ${created.id}, discount ${discountAmount}`,
      );
    }

    if (isFree) {
      for (const item of orderItems) {
        await grantCheckoutEnrollment(manager, userId, item.courseId, 0, order.currency);
      }
    }

    return created;
  }
}
