export interface CreateOrderPayload {
  couponId?: number;
  items: {
    courseId: number;
  }[];
}

export interface CreatePaymentPayload {
  orderId: number;
  gateway: string;
  description?: string;
}

export interface CreatePaymentResponse {
  id: number;
  orderId: number;
  gateway: string;
  amount: number;
  currency: string;
  status: string;
  transactionId: string;
  paymentUrl: string;
}
