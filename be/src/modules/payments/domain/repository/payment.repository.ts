import { Payment } from '../entity/payment.entity';

export const PAYMENT_REPOSITORY = Symbol('PAYMENT_REPOSITORY');

export interface FindPaymentsOptions {
  page: number;
  limit: number;
  orderId?: number;
  keyword?: string;
  status?: number;
  gateway?: string;
  sortBy?: string;
  sortOrder?: string;
}

export interface IPaymentRepository {
  findById(id: number): Promise<Payment | null>;
  findByOrderId(orderId: number): Promise<Payment | null>;
  findAll(options: FindPaymentsOptions): Promise<{ payments: Payment[]; total: number }>;
  create(payment: Payment): Promise<Payment>;
  update(payment: Payment): Promise<Payment>;
}
