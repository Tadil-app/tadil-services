import { DataReader } from '@tadil-database';
import {
  REQUEST_EVENT_BY_STATUS,
  REQUEST_STATUS_BY_EVENT,
  isRequestEvent,
  recipientsForWave,
  requestRole,
  type RequestReaction,
  type RequestRole,
} from '@tadil-notifications';
import type {
  OrderRequestNotificationDto,
  OrderRequestWaveDto,
  PaginatedOrderRequestNotificationsDto,
} from './dtos/orderRequestNotifications.dto';

export interface OrderRequestNotificationFilters {
  search?: string;
  status?: string;
  role?: string;
  event?: string;
  userId?: string;
  tailorId?: string;
  courierId?: string;
  reaction?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: string;
  pageSize?: string;
}

const REQUEST_STATUSES = Object.keys(REQUEST_EVENT_BY_STATUS);
const REACTIONS: RequestReaction[] = ['accepted', 'refused', 'no_reaction'];

function workerInvolved(userId: string) {
  return {
    OR: [
      { assignedTailorId: userId },
      { assignedCourierId: userId },
      { assignedReturnCourierId: userId },
      { rejectedTailors: { some: { id: userId } } },
      { rejectedCouriers: { some: { id: userId } } },
      { rejectedReturnCouriers: { some: { id: userId } } },
      { requestWaves: { some: { recipients: { some: { userId } } } } },
    ],
  };
}

function parseDateBound(value: string | undefined, endOfDay: boolean): Date | undefined {
  if (!value) return undefined;
  const parsed = new Date(value);
  if (isNaN(parsed.getTime())) return undefined;
  if (endOfDay) parsed.setUTCHours(23, 59, 59, 999);
  return parsed;
}

function countReactions(waves: OrderRequestWaveDto[]) {
  return waves.reduce(
    (totals, wave) => ({
      acceptedCount: totals.acceptedCount + wave.acceptedCount,
      refusedCount: totals.refusedCount + wave.refusedCount,
      noReactionCount: totals.noReactionCount + wave.noReactionCount,
    }),
    { acceptedCount: 0, refusedCount: 0, noReactionCount: 0 }
  );
}

export async function listOrderRequestNotifications(
  dataReader: DataReader,
  filters: OrderRequestNotificationFilters
): Promise<PaginatedOrderRequestNotificationsDto> {
  const pageNumber = Math.max(1, parseInt(filters.page ?? '1', 10) || 1);
  const size = Math.min(100, Math.max(1, parseInt(filters.pageSize ?? '20', 10) || 20));
  const dateFromBound = parseDateBound(filters.dateFrom, false);
  const dateToBound = parseDateBound(filters.dateTo, true);
  const event = filters.event && isRequestEvent(filters.event) ? filters.event : undefined;
  const role = filters.role === 'tailor' || filters.role === 'courier' ? (filters.role as RequestRole) : undefined;
  const reaction = REACTIONS.includes(filters.reaction as RequestReaction)
    ? (filters.reaction as RequestReaction)
    : undefined;
  const search = filters.search?.trim();

  const historyStatuses = event
    ? [REQUEST_STATUS_BY_EVENT[event]]
    : role === 'tailor'
      ? ['waitingForTailorAssignement']
      : role === 'courier'
        ? ['waitingForCourierAssignement', 'waitingForReturnCourierAssignement']
        : REQUEST_STATUSES;

  const orders = await dataReader.queries.order.findMany({
    where: {
      AND: [
        { history: { some: { status: { in: historyStatuses as any } } } },
        filters.status ? { status: filters.status as any } : { status: { not: 'pending' } },
        dateFromBound ? { date: { gte: dateFromBound } } : {},
        dateToBound ? { date: { lte: dateToBound } } : {},
        search
          ? {
              OR: [
                { reference: { contains: search, mode: 'insensitive' } },
                { customer: { firstName: { contains: search, mode: 'insensitive' } } },
                { customer: { lastName: { contains: search, mode: 'insensitive' } } },
              ],
            }
          : {},
        filters.userId ? workerInvolved(filters.userId) : {},
        filters.tailorId
          ? {
              OR: [
                { assignedTailorId: filters.tailorId },
                { rejectedTailors: { some: { id: filters.tailorId } } },
                { requestWaves: { some: { role: 'tailor', recipients: { some: { userId: filters.tailorId } } } } },
              ],
            }
          : {},
        filters.courierId
          ? {
              OR: [
                { assignedCourierId: filters.courierId },
                { assignedReturnCourierId: filters.courierId },
                { rejectedCouriers: { some: { id: filters.courierId } } },
                { rejectedReturnCouriers: { some: { id: filters.courierId } } },
                { requestWaves: { some: { role: 'courier', recipients: { some: { userId: filters.courierId } } } } },
              ],
            }
          : {},
      ],
    },
    include: {
      customer: true,
      address: true,
      assignedTailor: true,
      assignedCourier: true,
      assignedReturnCourier: true,
      rejectedTailors: true,
      rejectedCouriers: true,
      rejectedReturnCouriers: true,
      history: { orderBy: { timestamp: 'asc' } },
      requestWaves: {
        include: {
          recipients: { include: { user: true } },
        },
        orderBy: { sentAt: 'asc' },
      },
    },
    orderBy: { date: 'desc' },
  });

  const views: OrderRequestNotificationDto[] = [];
  for (const order of orders) {
    const state = {
      assignedTailorId: order.assignedTailorId,
      assignedCourierId: order.assignedCourierId,
      assignedReturnCourierId: order.assignedReturnCourierId,
      rejectedTailorIds: order.rejectedTailors.map((user) => user.id),
      rejectedCourierIds: order.rejectedCouriers.map((user) => user.id),
      rejectedReturnCourierIds: order.rejectedReturnCouriers.map((user) => user.id),
    };
    const knownWorkers = [
      order.assignedTailor,
      order.assignedCourier,
      order.assignedReturnCourier,
      ...order.rejectedTailors,
      ...order.rejectedCouriers,
      ...order.rejectedReturnCouriers,
    ].filter((user): user is NonNullable<typeof user> => !!user);

    const waves: OrderRequestWaveDto[] = [];
    for (const history of order.history) {
      const waveEvent = REQUEST_EVENT_BY_STATUS[history.status];
      if (!waveEvent) continue;
      if (event && waveEvent !== event) continue;
      const waveRole = requestRole(waveEvent);
      if (role && waveRole !== role) continue;

      const stored = order.requestWaves.find(
        (wave) => wave.historyId === history.id && wave.event === waveEvent
      );
      let recipients = recipientsForWave(
        waveEvent,
        state,
        (stored?.recipients ?? []).map((recipient) => ({
          userId: recipient.userId,
          firstName: recipient.user.firstName,
          lastName: recipient.user.lastName,
          phone: recipient.user.phone,
          deviceCount: recipient.deviceCount,
          pushSent: recipient.pushSent,
          sentAt: recipient.sentAt,
        })),
        knownWorkers.map((user) => ({
          id: user.id,
          firstName: user.firstName,
          lastName: user.lastName,
          phone: user.phone,
        }))
      );

      const workerId =
        waveRole === 'tailor' ? filters.tailorId || filters.userId : filters.courierId || filters.userId;
      if (workerId) recipients = recipients.filter((recipient) => recipient.userId === workerId);
      if (reaction) recipients = recipients.filter((recipient) => recipient.reaction === reaction);
      if ((workerId || reaction) && recipients.length === 0) continue;

      waves.push({
        id: stored?.id ?? history.id,
        event: waveEvent,
        role: waveRole,
        sentAt: (stored?.sentAt ?? history.timestamp).toISOString(),
        recipientsRecorded: !!stored,
        acceptedCount: recipients.filter((recipient) => recipient.reaction === 'accepted').length,
        refusedCount: recipients.filter((recipient) => recipient.reaction === 'refused').length,
        noReactionCount: recipients.filter((recipient) => recipient.reaction === 'no_reaction').length,
        recipients,
      });
    }

    if (waves.length === 0) continue;
    views.push({
      id: order.id,
      reference: order.reference,
      date: order.date.toISOString(),
      status: order.status,
      customerName: `${order.customer.firstName} ${order.customer.lastName}`,
      cityNameAr: order.address?.cityNameAr ?? undefined,
      cityNameEn: order.address?.cityNameEn ?? undefined,
      cityNameBn: order.address?.cityNameBn ?? undefined,
      cityNameHi: order.address?.cityNameHi ?? undefined,
      cityNameUr: order.address?.cityNameUr ?? undefined,
      districtNameAr: order.address?.districtNameAr ?? undefined,
      districtNameEn: order.address?.districtNameEn ?? undefined,
      districtNameBn: order.address?.districtNameBn ?? undefined,
      districtNameHi: order.address?.districtNameHi ?? undefined,
      districtNameUr: order.address?.districtNameUr ?? undefined,
      ...countReactions(waves),
      waves,
    });
  }

  return {
    data: views.slice((pageNumber - 1) * size, pageNumber * size),
    total: views.length,
    page: pageNumber,
    pageSize: size,
  };
}
