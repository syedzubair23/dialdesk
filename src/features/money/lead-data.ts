import "server-only";
import { listWorkerNames } from "@/features/workers/queries";
import { leadBalance, paymentsFor, type CustomerBalance, type Payment } from "./queries";

/** What the lead page's money block needs. Payments are admin-only; workers are id and name only (the server-rendered job rows label crews), never full worker rows. */
export async function leadMoneyData(leadId: number, isAdmin: boolean):
  Promise<{ balance: CustomerBalance; payments: Payment[]; workers: { id: number; name: string }[] }> {
  const [balance, payments, workers] = await Promise.all([
    leadBalance(leadId), isAdmin ? paymentsFor({ leadId }) : [], listWorkerNames(),
  ]);
  return { balance, payments, workers };
}
