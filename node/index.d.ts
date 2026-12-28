export interface Service { service: number | string; name: string; type: string; category: string; rate: string; min: string; max: string; refill?: boolean; cancel?: boolean; dripfeed?: boolean }
export interface OrderStatus { charge?: string; start_count?: string; status?: string; remains?: string; currency?: string; error?: string }
export class SmmError extends Error {}
export class UnknownResult extends SmmError {}
export class SmmApi {
  constructor(url: string, key: string, options?: { timeout?: number; retries?: number });
  services(): Promise<Service[]>;
  balance(): Promise<{ balance: string; currency: string }>;
  add(service: number | string, link: string, fields?: { quantity?: number; comments?: string | string[]; [field: string]: unknown }): Promise<number | string>;
  status(order: number | string): Promise<OrderStatus>;
  statuses(orders: (number | string)[]): Promise<Record<string, OrderStatus>>;
  refill(order: number | string): Promise<number | string>;
  refillStatus(refill: number | string): Promise<string>;
  cancel(orders: (number | string)[]): Promise<{ order: number; cancel: number | { error: string } }[]>;
}
