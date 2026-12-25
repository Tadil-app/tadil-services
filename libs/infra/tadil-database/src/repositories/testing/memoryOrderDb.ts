type RelationIds = {
  rejectedTailorIds: string[];
  rejectedCourierIds: string[];
  rejectedReturnCourierIds: string[];
};

export type MemoryOrder = {
  id: string;
  status: string;
  assignedTailorId: string | null;
  assignedCourierId: string | null;
  assignedReturnCourierId: string | null;
} & RelationIds;

const RELATION_FIELD: Record<string, keyof RelationIds> = {
  rejectedTailors: 'rejectedTailorIds',
  rejectedCouriers: 'rejectedCourierIds',
  rejectedReturnCouriers: 'rejectedReturnCourierIds',
};

function relationIds(order: MemoryOrder, relation: string): string[] {
  const field = RELATION_FIELD[relation];
  return field ? order[field] : [];
}

function matchesRelation(
  order: MemoryOrder,
  relation: string,
  clause: { none?: { id: string }; some?: { id: string } }
): boolean {
  const ids = relationIds(order, relation);
  if (clause.none) return !ids.includes(clause.none.id);
  if (clause.some) return ids.includes(clause.some.id);
  return true;
}

export function matchesWhere(order: MemoryOrder, where: Record<string, unknown> | undefined): boolean {
  if (!where) return true;
  if (Array.isArray(where.OR)) {
    return where.OR.some((clause) => matchesWhere(order, clause as Record<string, unknown>));
  }
  if (Array.isArray(where.AND)) {
    return where.AND.every((clause) => matchesWhere(order, clause as Record<string, unknown>));
  }

  for (const [key, expected] of Object.entries(where)) {
    if (key === 'OR' || key === 'AND') continue;
    if (RELATION_FIELD[key]) {
      if (!matchesRelation(order, key, expected as { none?: { id: string }; some?: { id: string } })) {
        return false;
      }
      continue;
    }
    if (expected && typeof expected === 'object' && 'in' in (expected as object)) {
      if (!(expected as { in: unknown[] }).in.includes((order as Record<string, unknown>)[key])) {
        return false;
      }
      continue;
    }
    if ((order as Record<string, unknown>)[key] !== expected) return false;
  }
  return true;
}

export function createMemoryOrderDb(initial: Partial<MemoryOrder> & { id: string; status: string }) {
  const order: MemoryOrder = {
    assignedTailorId: null,
    assignedCourierId: null,
    assignedReturnCourierId: null,
    rejectedTailorIds: [],
    rejectedCourierIds: [],
    rejectedReturnCourierIds: [],
    ...initial,
  };
  const history: string[] = [];

  const db = {
    order: {
      updateMany: jest.fn(async ({ where, data }: { where: Record<string, unknown>; data: Record<string, unknown> }) => {
        if (!matchesWhere(order, where)) return { count: 0 };
        Object.assign(order, data);
        return { count: 1 };
      }),
      findFirst: jest.fn(async ({ where }: { where: Record<string, unknown> }) =>
        matchesWhere(order, where) ? { id: order.id } : null
      ),
      update: jest.fn(async ({ where, data }: { where: { id: string }; data: Record<string, unknown> }) => {
        if (order.id !== where.id) throw new Error('Order not found');
        for (const [relation, clause] of Object.entries(data)) {
          const field = RELATION_FIELD[relation];
          const connect = (clause as { connect?: { id: string }[] })?.connect;
          if (field && connect) {
            for (const item of connect) {
              if (!order[field].includes(item.id)) order[field].push(item.id);
            }
            continue;
          }
          (order as Record<string, unknown>)[relation] = clause;
        }
        return order;
      }),
    },
    orderStatusHistory: {
      create: jest.fn(async ({ data }: { data: { status: string } }) => {
        history.push(data.status);
        return data;
      }),
    },
    $transaction: jest.fn(async (fn: (tx: unknown) => Promise<unknown>) => fn(db)),
  };

  return { db, order, history };
}
