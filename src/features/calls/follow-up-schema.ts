import { z } from "zod";
import { checkFollowUp } from "@/lib/dates";
import { logOutcomeSchema } from "./schema";

const shape = logOutcomeSchema.shape.followUpAt.unwrap();

/** The follow-up field: the server's shape rule, then the same existence and not-in-the-past check the action runs. */
export const followUpFormSchema = z.object({
  followUpAt: z.string().min(1, "Pick a date and time").pipe(shape),
}).superRefine((v, ctx) => {
  const checked = checkFollowUp(v.followUpAt, new Date());
  if (!checked.ok) ctx.addIssue({ code: "custom", path: ["followUpAt"], message: checked.error });
});
