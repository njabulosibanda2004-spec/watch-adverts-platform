declare module "paynow" {
  interface Payment {
    add(name: string, amount: number): void;
  }

  interface PaymentResponse {
    success: boolean;
    redirectUrl?: string;
    pollUrl?: string;
  }

  interface PollResponse {
    paid(): boolean;
  }

  class Paynow {
    constructor(integrationId: string, integrationKey: string);
    createPayment(reference: string, email: string): Payment;
    send(payment: Payment): Promise<PaymentResponse>;
    pollTransaction(url: string): Promise<PollResponse>;
  }

  export = Paynow;
}
