import { servesArea, servesAnyArea, type ServiceArea } from './area';
import { chatPushText, orderPushText } from './messages';
import { ChatNotifier, planChatRecipientIds } from './chat.notifier';
import { OrderNotifier, planOrderPush, type OrderSnapshot } from './order.notifier';
import { reactionFor, recipientsForWave } from './request-reactions';
import type { PushMessage, PushSender } from './push.sender';

const area = (over: Partial<ServiceArea> = {}): ServiceArea => ({
  cityId: 1,
  cityNameEn: 'Riyadh',
  districtId: null,
  districtNameEn: null,
  ...over,
});

describe('servesArea', () => {
  it('matches the city by id, else by name', () => {
    expect(servesArea(area(), area())).toBe(true);
    expect(servesArea(area(), area({ cityId: 2 }))).toBe(false);
    expect(servesArea(area({ cityId: null }), area({ cityId: 9 }))).toBe(true);
    expect(servesArea(area({ cityId: null }), area({ cityId: 9, cityNameEn: 'Jeddah' }))).toBe(false);
  });

  it('lets a district narrow the city only when both sides have one', () => {
    const olaya = area({ districtId: 'd1', districtNameEn: 'Olaya' });
    expect(servesArea(olaya, area())).toBe(true); // order has no district
    expect(servesArea(area(), olaya)).toBe(true); // worker serves the whole city
    expect(servesArea(olaya, olaya)).toBe(true);
    expect(servesArea(olaya, area({ districtId: 'd2', districtNameEn: 'Malaz' }))).toBe(false);
    expect(
      servesArea(area({ districtNameEn: 'Olaya' }), area({ districtId: 'x', districtNameEn: 'Olaya' }))
    ).toBe(true);
  });

  it('matches when any coverage area serves the order', () => {
    const olaya = area({ districtId: 'd1', districtNameEn: 'Olaya' });
    const jeddah = area({ cityId: 2, cityNameEn: 'Jeddah', districtId: 'j1', districtNameEn: 'Al Hamra' });
    expect(servesAnyArea([olaya, jeddah], olaya)).toBe(true);
    expect(servesAnyArea([olaya, jeddah], jeddah)).toBe(true);
    expect(servesAnyArea([olaya], jeddah)).toBe(false);
  });
});

const snapshot = (over: Partial<OrderSnapshot> = {}): OrderSnapshot => ({
  status: 'waitingForTailorAssignement',
  assignedTailorId: null,
  address: area(),
  rejectedTailorIds: [],
  rejectedCourierIds: [],
  rejectedReturnCourierIds: [],
  ...over,
});

describe('planOrderPush', () => {
  it('offers a paid order to the area tailors who have not declined it', () => {
    expect(planOrderPush(snapshot({ rejectedTailorIds: ['t9'] }))).toEqual([
      { event: 'tailor.orderAvailable', role: 'tailor', exclude: ['t9'] },
    ]);
  });

  it('tells the tailor an admin assigned, and calls the drivers', () => {
    expect(planOrderPush(snapshot({ status: 'waitingForCourierAssignement', assignedTailorId: 't1' }))).toEqual([
      { event: 'tailor.orderAssigned', userId: 't1' },
      { event: 'courier.pickupAvailable', role: 'courier', exclude: [] },
    ]);
  });

  it('does not tell a tailor about the order they just accepted', () => {
    const targets = planOrderPush(snapshot({ status: 'waitingForCourierAssignement', assignedTailorId: 't1' }), 't1');
    expect(targets).toEqual([{ event: 'courier.pickupAvailable', role: 'courier', exclude: [] }]);
  });

  it('calls return drivers when the work is ready', () => {
    expect(
      planOrderPush(snapshot({ status: 'waitingForReturnCourierAssignement', rejectedReturnCourierIds: ['c2'] }))
    ).toEqual([{ event: 'courier.returnAvailable', role: 'courier', exclude: ['c2'] }]);
  });

  it('stays quiet for other statuses', () => {
    for (const status of ['pending', 'inProgress', 'waitingForPickupFromCustomer', 'done']) {
      expect(planOrderPush(snapshot({ status }))).toEqual([]);
    }
  });
});

describe('orderPushText', () => {
  it('fills the reference and falls back to Arabic', () => {
    expect(orderPushText('tailor.orderAssigned', 'en', 'TAD-1').body).toBe('Order TAD-1 has been assigned to you.');
    expect(orderPushText('tailor.orderAssigned', 'xx', 'TAD-1').title).toBe('تم إسناد طلب جديد إليك');
  });
});

describe('chatPushText', () => {
  it('uses a text preview and media labels', () => {
    expect(chatPushText('courier.chatMessage', 'en', 'TAD-1', 'TEXT', '  Hello  world  ').body).toBe('Hello world');
    expect(chatPushText('courier.chatMessage', 'en', 'TAD-1', 'IMAGE', 'key').body).toBe('Photo');
    expect(chatPushText('courier.chatMessage', 'ar', 'TAD-1', 'AUDIO', 'key').title).toBe('رسالة جديدة · TAD-1');
  });
});

describe('planChatRecipientIds', () => {
  const order = {
    customerId: 'cu1',
    assignedTailorId: 't1',
    assignedCourierId: 'c1',
    assignedReturnCourierId: 'c2',
  };

  it('notifies the driver when the customer writes on COURIER', () => {
    expect(planChatRecipientIds(order, 'COURIER', 'cu1')).toEqual(expect.arrayContaining(['c1', 'c2']));
    expect(planChatRecipientIds(order, 'COURIER', 'cu1')).not.toContain('cu1');
  });

  it('skips people already in the chat room', () => {
    expect(planChatRecipientIds(order, 'COURIER', 'cu1', ['c1'])).toEqual(['c2']);
  });

  it('covers tailor and tailor-courier channels', () => {
    expect(planChatRecipientIds(order, 'TAILOR', 't1')).toEqual(['cu1']);
    expect(planChatRecipientIds(order, 'TAILOR_COURIER', 't1').sort()).toEqual(['c1', 'c2']);
  });
});

describe('OrderNotifier', () => {
  class FakeSender implements PushSender {
    sent: PushMessage[] = [];
    dead: string[] = [];
    async send(message: PushMessage) {
      this.sent.push(message);
      return message.tokens.filter((t) => this.dead.includes(t));
    }
  }

  const user = (id: string, address: ServiceArea | null, tokens: { token: string; locale: string }[], phone = '0500000000') => ({
    id,
    phone,
    addresses: address ? [address] : [],
    coverages: [] as ServiceArea[],
    deviceTokens: tokens,
  });

  function setup(order: Record<string, unknown>, users: ReturnType<typeof user>[]) {
    const claimed = new Set<string>();
    const deleted: string[] = [];
    const waves: unknown[] = [];
    const db = {
      order: { findUnique: jest.fn(async () => order) },
      pushDispatch: {
        createMany: jest.fn(async ({ data }: { data: { key: string }[] }) => {
          if (claimed.has(data[0].key)) return { count: 0 };
          claimed.add(data[0].key);
          return { count: 1 };
        }),
      },
      user: {
        findMany: jest.fn(async ({ where }: { where: { id?: { in?: string[]; notIn?: string[] }; role?: string } }) =>
          users.filter((u) =>
            where.id?.in
              ? where.id.in.includes(u.id)
              : !where.id?.notIn?.includes(u.id) && u.id.startsWith(where.role === 'tailor' ? 't' : 'c')
          )
        ),
      },
      deviceToken: {
        deleteMany: jest.fn(async ({ where }: { where: { token: { in: string[] } } }) => {
          deleted.push(...where.token.in);
        }),
      },
      orderRequestWave: {
        create: jest.fn(async ({ data }: { data: unknown }) => {
          waves.push(data);
          return data;
        }),
      },
    };
    const sender = new FakeSender();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return { notifier: new OrderNotifier(db as any, sender), sender, deleted, waves };
  }

  const order = (over: Record<string, unknown> = {}) => ({
    reference: 'TAD-100',
    status: 'waitingForTailorAssignement',
    assignedTailorId: null,
    address: area({ districtId: 'd1', districtNameEn: 'Olaya' }),
    rejectedTailors: [],
    rejectedCouriers: [],
    rejectedReturnCouriers: [],
    history: [{ id: 'h1', status: 'waitingForTailorAssignement' }],
    ...over,
  });

  it('sends once per status change, in each phone language, to the right area only', async () => {
    const { notifier, sender, waves } = setup(order({ rejectedTailors: [{ id: 't4' }] }), [
      user('t1', area(), [{ token: 'a', locale: 'ar' }]),
      user('t2', area({ districtId: 'd1' }), [{ token: 'b', locale: 'en' }, { token: 'c', locale: 'ar' }]),
      user('t3', area({ districtId: 'd2' }), [{ token: 'd', locale: 'ar' }]), // other district
      user('t4', area(), [{ token: 'e', locale: 'ar' }]), // declined
      user('t5', area({ cityId: 7 }), [{ token: 'f', locale: 'ar' }]), // other city
      user('t6', area(), [{ token: 'g', locale: 'ar' }], 'deleted-123'),
    ]);

    expect(await notifier.dispatch('o1')).toBe(3);
    expect(sender.sent.map((m) => [m.tokens, m.title])).toEqual([
      [['a', 'c'], 'طلب جديد متاح'],
      [['b'], 'New order available'],
    ]);
    expect(sender.sent[0].data).toEqual({ type: 'tailor.orderAvailable', orderId: 'o1', reference: 'TAD-100' });
    expect(waves).toEqual([
      {
        orderId: 'o1',
        historyId: 'h1',
        event: 'tailor.orderAvailable',
        role: 'tailor',
        recipients: {
          create: [
            { userId: 't1', deviceCount: 1, pushSent: true },
            { userId: 't2', deviceCount: 2, pushSent: true },
          ],
        },
      },
    ]);

    // A retried payment confirmation sees the same history row: no repeat.
    expect(await notifier.dispatch('o1')).toBe(0);
    expect(sender.sent).toHaveLength(2);
  });

  it('notifies a tailor who covers the order district among several areas', async () => {
    const multi = user('t7', area({ districtId: 'd2' }), [{ token: 'h', locale: 'en' }]);
    multi.coverages = [
      area({ districtId: 'd2', districtNameEn: 'Malaz' }),
      area({ districtId: 'd1', districtNameEn: 'Olaya' }),
    ];
    const { notifier, sender } = setup(order(), [multi]);
    expect(await notifier.dispatch('o1')).toBe(1);
    expect(sender.sent[0].tokens).toEqual(['h']);
  });

  it('keeps covering the address when the tailor also has other zones', async () => {
    const tailor = user('t9', area({ districtId: 'd1' }), [{ token: 'i', locale: 'en' }]);
    tailor.coverages = [area({ districtId: 'd2', districtNameEn: 'Malaz' })];
    const { notifier } = setup(order(), [tailor]);
    expect(await notifier.dispatch('o1')).toBe(1);
  });

  it('forgets tokens FCM reports as dead', async () => {
    const { notifier, sender, deleted } = setup(order(), [user('t1', area(), [{ token: 'a', locale: 'ar' }])]);
    sender.dead = ['a'];
    await notifier.dispatch('o1');
    expect(deleted).toEqual(['a']);
  });

  it('ignores an order whose latest history does not match its status', async () => {
    const { notifier, sender } = setup(order({ history: [{ id: 'h0', status: 'pending' }] }), [
      user('t1', area(), [{ token: 'a', locale: 'ar' }]),
    ]);
    expect(await notifier.dispatch('o1')).toBe(0);
    expect(sender.sent).toHaveLength(0);
  });

  it('records a tailor who covers the area even without a phone token', async () => {
    const { notifier, sender, waves } = setup(order(), [
      user('t1', area(), [{ token: 'a', locale: 'ar' }]),
      user('t8', area(), []),
    ]);
    expect(await notifier.dispatch('o1')).toBe(1);
    expect(sender.sent[0].tokens).toEqual(['a']);
    expect(waves).toEqual([
      {
        orderId: 'o1',
        historyId: 'h1',
        event: 'tailor.orderAvailable',
        role: 'tailor',
        recipients: {
          create: [
            { userId: 't1', deviceCount: 1, pushSent: true },
            { userId: 't8', deviceCount: 0, pushSent: false },
          ],
        },
      },
    ]);
  });

  it('never throws from the fire-and-forget entry point', async () => {
    const { notifier } = setup(order(), []);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (notifier as any)._db.order.findUnique = jest.fn(async () => {
      throw new Error('db down');
    });
    const spy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => notifier.orderStatusChanged('o1')).not.toThrow();
    await new Promise((r) => setImmediate(r));
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
  });
});

describe('ChatNotifier', () => {
  class FakeSender implements PushSender {
    sent: PushMessage[] = [];
    dead: string[] = [];
    async send(message: PushMessage) {
      this.sent.push(message);
      return message.tokens.filter((t) => this.dead.includes(t));
    }
  }

  it('pushes to the courier when the customer sends on COURIER', async () => {
    const deleted: string[] = [];
    const db = {
      order: {
        findUnique: jest.fn(async () => ({
          reference: 'TAD-200',
          customerId: 'cu1',
          assignedTailorId: 't1',
          assignedCourierId: 'c1',
          assignedReturnCourierId: null,
        })),
      },
      user: {
        findMany: jest.fn(async ({ where }: { where: { id: { in: string[] } } }) =>
          [
            {
              id: 'c1',
              role: 'courier',
              phone: '0500000001',
              deviceTokens: [{ token: 'tok-c', locale: 'en' }],
            },
            {
              id: 'cu1',
              role: 'customer',
              phone: '0500000002',
              deviceTokens: [{ token: 'tok-cu', locale: 'ar' }],
            },
          ].filter((u) => where.id.in.includes(u.id))
        ),
      },
      deviceToken: {
        deleteMany: jest.fn(async ({ where }: { where: { token: { in: string[] } } }) => {
          deleted.push(...where.token.in);
        }),
      },
    };
    const sender = new FakeSender();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const notifier = new ChatNotifier(db as any, sender);

    expect(
      await notifier.dispatch({
        orderId: 'o1',
        channel: 'COURIER',
        senderId: 'cu1',
        messageType: 'TEXT',
        content: 'Where are you?',
      })
    ).toBe(1);

    expect(sender.sent).toHaveLength(1);
    expect(sender.sent[0].tokens).toEqual(['tok-c']);
    expect(sender.sent[0].title).toBe('New message · TAD-200');
    expect(sender.sent[0].body).toBe('Where are you?');
    expect(sender.sent[0].data).toEqual({
      type: 'courier.chatMessage',
      orderId: 'o1',
      reference: 'TAD-200',
      channel: 'COURIER',
    });
  });

  it('skips recipients already watching the chat', async () => {
    const db = {
      order: {
        findUnique: jest.fn(async () => ({
          reference: 'TAD-201',
          customerId: 'cu1',
          assignedTailorId: null,
          assignedCourierId: 'c1',
          assignedReturnCourierId: null,
        })),
      },
      user: { findMany: jest.fn(async () => []) },
      deviceToken: { deleteMany: jest.fn() },
    };
    const sender = new FakeSender();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const notifier = new ChatNotifier(db as any, sender);

    expect(
      await notifier.dispatch({
        orderId: 'o1',
        channel: 'COURIER',
        senderId: 'cu1',
        messageType: 'TEXT',
        content: 'Hi',
        excludeUserIds: ['c1'],
      })
    ).toBe(0);
    expect(db.user.findMany).not.toHaveBeenCalled();
    expect(sender.sent).toHaveLength(0);
  });
});

describe('request reactions', () => {
  const order = {
    assignedTailorId: 't1',
    assignedCourierId: null,
    assignedReturnCourierId: null,
    rejectedTailorIds: ['t2'],
    rejectedCourierIds: [],
    rejectedReturnCourierIds: [],
  };

  it('marks accept, refuse, and silence on a tailor request', () => {
    expect(reactionFor('tailor.orderAvailable', 't1', order)).toBe('accepted');
    expect(reactionFor('tailor.orderAvailable', 't2', order)).toBe('refused');
    expect(reactionFor('tailor.orderAvailable', 't3', order)).toBe('no_reaction');
  });

  it('keeps stored recipients and adds a later refusal missing from the log', () => {
    const recipients = recipientsForWave(
      'tailor.orderAvailable',
      order,
      [
        {
          userId: 't1',
          firstName: 'Amina',
          lastName: 'Tailor',
          phone: '0501',
          deviceCount: 1,
          pushSent: true,
          sentAt: new Date('2026-12-01T10:00:00.000Z'),
        },
        {
          userId: 't3',
          firstName: 'Noura',
          lastName: 'Silent',
          phone: '0503',
          deviceCount: 1,
          pushSent: true,
          sentAt: new Date('2026-12-01T10:00:00.000Z'),
        },
      ],
      [{ id: 't2', firstName: 'Huda', lastName: 'Declined', phone: '0502' }]
    );
    expect(recipients.map((item) => [item.userId, item.reaction])).toEqual([
      ['t1', 'accepted'],
      ['t2', 'refused'],
      ['t3', 'no_reaction'],
    ]);
  });
});
