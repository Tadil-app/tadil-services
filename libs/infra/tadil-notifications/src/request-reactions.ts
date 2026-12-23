export const REQUEST_EVENTS = [
  'tailor.orderAvailable',
  'courier.pickupAvailable',
  'courier.returnAvailable',
] as const;

export type RequestEvent = (typeof REQUEST_EVENTS)[number];
export type RequestRole = 'tailor' | 'courier';
export type RequestReaction = 'accepted' | 'refused' | 'no_reaction';

export const REQUEST_STATUS_BY_EVENT: Record<RequestEvent, string> = {
  'tailor.orderAvailable': 'waitingForTailorAssignement',
  'courier.pickupAvailable': 'waitingForCourierAssignement',
  'courier.returnAvailable': 'waitingForReturnCourierAssignement',
};

export const REQUEST_EVENT_BY_STATUS: Record<string, RequestEvent> = {
  waitingForTailorAssignement: 'tailor.orderAvailable',
  waitingForCourierAssignement: 'courier.pickupAvailable',
  waitingForReturnCourierAssignement: 'courier.returnAvailable',
};

export function isRequestEvent(value: string): value is RequestEvent {
  return (REQUEST_EVENTS as readonly string[]).includes(value);
}

export function requestRole(event: RequestEvent): RequestRole {
  return event === 'tailor.orderAvailable' ? 'tailor' : 'courier';
}

export interface RequestOrderState {
  assignedTailorId: string | null;
  assignedCourierId: string | null;
  assignedReturnCourierId: string | null;
  rejectedTailorIds: string[];
  rejectedCourierIds: string[];
  rejectedReturnCourierIds: string[];
}

export function assignedIdFor(event: RequestEvent, order: RequestOrderState): string | null {
  if (event === 'tailor.orderAvailable') return order.assignedTailorId;
  if (event === 'courier.pickupAvailable') return order.assignedCourierId;
  return order.assignedReturnCourierId;
}

export function rejectedIdsFor(event: RequestEvent, order: RequestOrderState): string[] {
  if (event === 'tailor.orderAvailable') return order.rejectedTailorIds;
  if (event === 'courier.pickupAvailable') return order.rejectedCourierIds;
  return order.rejectedReturnCourierIds;
}

/** What this worker did after the request: take it, decline it, or stay silent. */
export function reactionFor(event: RequestEvent, userId: string, order: RequestOrderState): RequestReaction {
  if (assignedIdFor(event, order) === userId) return 'accepted';
  if (rejectedIdsFor(event, order).includes(userId)) return 'refused';
  return 'no_reaction';
}

export interface StoredRecipient {
  userId: string;
  firstName: string;
  lastName: string;
  phone: string;
  deviceCount: number;
  pushSent: boolean;
  sentAt: Date;
}

export interface NamedWorker {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
}

export interface RequestRecipientView {
  userId: string;
  firstName: string;
  lastName: string;
  phone: string;
  deviceCount: number;
  pushSent: boolean;
  sentAt: string | null;
  reaction: RequestReaction;
}

/**
 * Recipients shown for one wave: the stored pool, plus anyone who later
 * accepted or refused even if they were missing from the log.
 */
export function recipientsForWave(
  event: RequestEvent,
  order: RequestOrderState,
  stored: StoredRecipient[],
  knownWorkers: NamedWorker[]
): RequestRecipientView[] {
  const byId = new Map<string, RequestRecipientView>();
  for (const recipient of stored) {
    byId.set(recipient.userId, {
      userId: recipient.userId,
      firstName: recipient.firstName,
      lastName: recipient.lastName,
      phone: recipient.phone,
      deviceCount: recipient.deviceCount,
      pushSent: recipient.pushSent,
      sentAt: recipient.sentAt.toISOString(),
      reaction: reactionFor(event, recipient.userId, order),
    });
  }

  const extras = [assignedIdFor(event, order), ...rejectedIdsFor(event, order)].filter(
    (id): id is string => !!id
  );
  for (const userId of extras) {
    if (byId.has(userId)) continue;
    const worker = knownWorkers.find((item) => item.id === userId);
    byId.set(userId, {
      userId,
      firstName: worker?.firstName ?? '',
      lastName: worker?.lastName ?? '',
      phone: worker?.phone ?? '',
      deviceCount: 0,
      pushSent: false,
      sentAt: null,
      reaction: reactionFor(event, userId, order),
    });
  }

  const rank: Record<RequestReaction, number> = { accepted: 0, refused: 1, no_reaction: 2 };
  return [...byId.values()].sort((a, b) => {
    const byReaction = rank[a.reaction] - rank[b.reaction];
    if (byReaction !== 0) return byReaction;
    return `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`);
  });
}
