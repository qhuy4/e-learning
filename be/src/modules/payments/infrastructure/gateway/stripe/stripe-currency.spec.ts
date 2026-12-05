import { StripeService } from './stripe.service';

describe('Stripe VND amounts', () => {
  it('sends VND as a zero-decimal amount and reads the same amount from the webhook', async () => {
    const create = jest.fn().mockResolvedValue({ id: 'session_test', url: 'https://example.invalid' });
    const constructEvent = jest.fn().mockReturnValue({
      type: 'checkout.session.completed',
      data: { object: { id: 'session_test', metadata: { orderId: '8' }, amount_total: 250000, currency: 'vnd', payment_status: 'paid' } },
    });
    const service = new StripeService({ get: (_key: string, fallback: string) => fallback } as never);
    (service as unknown as { stripe: unknown }).stripe = { checkout: { sessions: { create } }, webhooks: { constructEvent } };
    await service.createPaymentUrl({ orderId: 8, amount: 250000, currency: 'VND' });
    expect(create).toHaveBeenCalledWith(expect.objectContaining({
      line_items: [expect.objectContaining({ price_data: expect.objectContaining({ unit_amount: 250000 }) })],
    }), undefined);
    await expect(service.verifyCallback({ query: { 'stripe-signature': 'test', rawBody: '{}' } })).resolves.toMatchObject({ orderId: 8, amount: 250000, status: 'success' });
  });
});
