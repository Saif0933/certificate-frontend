export const pageSize = 10;
export type Summary = {
  users: number;
  applications: number;
  collected: number;
  pending: number;
};

type Timestamp = string | Date;
export type Account = {
  id: string;
  name: string;
  email: string;
  mobile: string;
  active: boolean;
  verified: boolean;
  createdAt: Timestamp;
  role: string;
  applications: number;
};

export type Order = {
  id: string;
  provider: string;
  gateway: string;
  status: string;
  currency: string;
  amount: number;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  payments: {
    id: string;
    provider: string;
    amount: number;
    status: string;
    method: string | null;
    createdAt: Timestamp;
    updatedAt: Timestamp;
    paidAt: Timestamp | null;
    failureCode: string | null;
    proofRejection?: string | null;
    bankReference: string | null;
    cardholderName: string | null;
    cardLast4: string | null;
    proof?: {
      id: string;
      submittedAt: Timestamp;
      verifiedAt: Timestamp | null;
      verifiedBy: { name: string } | null;
    } | null;
    refund: {
      id: string;
      provider: string | null;
      amount: number;
      status: string;
      createdAt: Timestamp;
      updatedAt: Timestamp;
    } | null;
  }[];
};

export type PaymentRow = Order & {
  application: {
    id: string;
    number: string;
    status: string;
    service: { name: string };
    user: Pick<Account, "id" | "name" | "email" | "mobile">;
  };
};

export function orderStatus(order: Order) {
  return order.payments.some((p) => p.refund?.status === "PROCESSED")
    ? "REFUNDED"
    : order.status;
}

export type UserDetail = Account & {
  updatedAt: Timestamp;
  consent: Timestamp;
  lastLoginAt: Timestamp | null;
  records: {
    id: string;
    number: string;
    service: string;
    status: string;
    createdAt: Timestamp;
    submitted: Timestamp | null;
    fields: [string, string][];
    documents: { name: string; path: string }[];
    order: Order | null;
  }[];
};

export type PageData<T> = { rows: T[]; total: number };
