import { CreateBookingCommand } from '../command/create-booking.command';
import { CreateBookingHandler } from './create-booking.handler';
import { AvailabilityRepository } from '../../infrastructure/repository/availability.repository';

describe('booking price and availability', () => {
  const recurring = [
    { start_time: '09:00:00', end_time: '10:00:00', is_active: true },
    { start_time: '11:00:00', end_time: '12:00:00', is_active: true },
  ];
  const calendar = new AvailabilityRepository(
    {
      manager: {
        find: jest.fn(async (entity) =>
          entity.name.includes('Recurring') ? recurring : [],
        ),
      },
    } as never,
    { find: jest.fn().mockResolvedValue([]) } as never,
  );
  const bookings = {
    findOverlap: jest.fn().mockResolvedValue(null),
    create: jest.fn().mockResolvedValue({ id: 1 }),
  };
  const profiles = { findOne: jest.fn() };
  const handler = new CreateBookingHandler(
    bookings as never,
    calendar,
    profiles as never,
    {
      run: (work) => work({ query: jest.fn().mockResolvedValue([]) }),
      afterCommit: (work) => work(),
    } as never,
    { publish: jest.fn() } as never,
  );
  const request = (start = '09:00:00', end = '09:15:00') =>
    new CreateBookingCommand(1, 2, '2035-07-15', start, end);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it.each([[0, 0], [40_000, 10_000]])(
    'calculates a 15-minute booking at %i VND/hour as %i VND',
    async (hourlyRate, expected) => {
      profiles.findOne.mockResolvedValue({ hourlyRate });
      await handler.execute(request());
      expect(bookings.create).toHaveBeenCalledWith(expect.objectContaining({
        hourly_rate: hourlyRate, total_amount: expected,
      }));
    },
  );

  it('rejects an old hourly rate below the new minimum', async () => {
    profiles.findOne.mockResolvedValue({ hourlyRate: 39_999 });
    await expect(handler.execute(request())).rejects.toThrow('40.000');
    expect(bookings.create).not.toHaveBeenCalled();
  });

  it('blocks a free booking shorter than 15 minutes', async () => {
    profiles.findOne.mockResolvedValue({ hourlyRate: 0 });
    await expect(handler.execute(request('09:00', '09:14'))).rejects.toThrow('15 phút');
    expect(bookings.create).not.toHaveBeenCalled();
  });

  it('blocks a free booking in the gap between available windows', async () => {
    profiles.findOne.mockResolvedValue({ hourlyRate: 0 });
    await expect(handler.execute(request('10:15', '10:30'))).rejects.toMatchObject({ statusCode: 409 });
    expect(bookings.create).not.toHaveBeenCalled();
  });
});
