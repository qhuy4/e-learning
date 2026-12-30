import { IQueryHandler, QueryBus, QueryHandler } from '@nestjs/cqrs';
import { Inject, HttpStatus } from '@nestjs/common';
import { DataSource } from 'typeorm';

import { GetMyOrderByIdQuery, GetMyPendingCourseOrderQuery } from '@/modules/orders/application/query/get-my-order-by-id.query';
import {
  ORDER_REPOSITORY,
  IOrderRepository,
} from '@/modules/orders/domain/repository/order.repository';
import { AppException } from '@/common/exception/app.exception';
import { ErrorCode } from '@/common/enum/error-code.enum';

@QueryHandler(GetMyOrderByIdQuery)
export class GetMyOrderByIdHandler
  implements IQueryHandler<GetMyOrderByIdQuery>
{
  constructor(
    @Inject(ORDER_REPOSITORY)
    private readonly orderRepository: IOrderRepository,
    private readonly dataSource: DataSource,
  ) {}

  async execute(query: GetMyOrderByIdQuery) {
    const order = await this.orderRepository.findById(query.data.id);

    if (!order || order.userId !== query.data.userId) {
      throw new AppException(ErrorCode.ORDER_NOT_FOUND, HttpStatus.NOT_FOUND);
    }

    const [payment] = await this.dataSource.query(
      `SELECT id, status, gateway,
         checkout_url IS NOT NULL AND (checkout_expires_at IS NULL OR checkout_expires_at > NOW()) AS checkout_open
       FROM payments WHERE order_id=$1
       ORDER BY (status='3') DESC, (status IN ('1','2')) DESC, id DESC LIMIT 1`,
      [order.id],
    );
    return {
      id: order.id,
      orderCode: order.orderCode,
      subtotal: order.subtotal,
      discountAmount: order.discountAmount,
      total: order.total,
      currency: order.currency,
      status: order.status,
      paymentId: payment ? Number(payment.id) : null,
      paymentStatus: payment ? Number(payment.status) : null,
      paymentGateway: payment?.gateway ?? null,
      paymentCheckoutOpen: payment?.checkout_open ?? false,
      paidAt: order.paidAt,
      createdAt: order.createdAt,
      items: (order.items ?? []).map((item: any) => ({
        id: item.id,
        courseId: item.courseId,
        courseSlug: item.course?.slug ?? null,
        courseTitle: item.course?.title ?? '',
        courseThumbnail: item.course?.thumbnail ?? null,
        unitPrice: item.unitPrice,
        finalPrice: item.finalPrice,
      })),
    };
  }
}

@QueryHandler(GetMyPendingCourseOrderQuery)
export class GetMyPendingCourseOrderHandler implements IQueryHandler<GetMyPendingCourseOrderQuery> {
  constructor(private readonly dataSource: DataSource, private readonly queries: QueryBus) {}

  async execute({ data: { userId, courseId } }: GetMyPendingCourseOrderQuery) {
    const [pending] = await this.dataSource.query(
      `SELECT o.id FROM orders o JOIN order_items item ON item.order_id=o.id
       WHERE o.user_id=$1 AND o.status='1' AND item.course_id=$2
         AND NOT EXISTS (SELECT 1 FROM order_items other WHERE other.order_id=o.id AND other.id<>item.id)
         AND NOT EXISTS (SELECT 1 FROM enrollments e WHERE e.user_id=$1 AND e.course_id=$2
           AND e.status IN (1,2) AND e.deleted_at IS NULL)
       ORDER BY EXISTS (SELECT 1 FROM payments p WHERE p.order_id=o.id AND p.status IN ('1','2','3')) DESC,
         EXISTS (SELECT 1 FROM payments p WHERE p.order_id=o.id) DESC, o.id DESC LIMIT 1`,
      [userId, courseId],
    );
    if (!pending) return null;
    const order = await this.queries.execute(new GetMyOrderByIdQuery({ userId, id: Number(pending.id) }));
    return order.status === 1 ? order : null;
  }
}
