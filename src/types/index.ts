export type SubscriptionPlan = "monthly" | "yearly" | null;

export interface User {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  subscription: SubscriptionPlan;
  subscriptionStatus: "active" | "inactive" | "cancelled";
  subscriptionEndsAt?: string;
  stripeCustomerId?: string;
  cryptoChargeId?: string;
  createdAt: string;
}

export interface Signal {
  id: string;
  ticker: string;
  type: "BUY" | "SELL" | "SHORT";
  price: number;
  stopLoss: number;
  takeProfit: number;
  confidence: number;
  timestamp: string;
  status: "active" | "closed" | "hit_tp" | "hit_sl";
}

export interface SessionPayload {
  userId: string;
  email: string;
  name: string;
  subscription: SubscriptionPlan;
  subscriptionStatus: string;
  subscriptionEndsAt?: string;
  subscriptionExpired?: boolean;
}
