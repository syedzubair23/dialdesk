import { z } from "zod";
import { dateField, noteField } from "@/features/jobs/schema";
import { checkAmount, checkReceivedDate } from "./rules";

/** What the hand-over form holds (text from inputs); the date and note rules are the server's. */
export const handoverFormSchema = (today: string) => z.object({
  amount: z.string().trim().min(1, "Enter an amount"), receivedDate: z.string().min(1, "Pick a date").pipe(dateField), note: noteField,
}).superRefine((v, ctx) => {
  const amountError = Number(v.amount) < 0 ? "Enter an amount" : checkAmount(Number(v.amount));
  if (amountError) ctx.addIssue({ code: "custom", path: ["amount"], message: amountError });
  const dateError = checkReceivedDate(v.receivedDate, today);
  if (dateError) ctx.addIssue({ code: "custom", path: ["receivedDate"], message: dateError });
});
