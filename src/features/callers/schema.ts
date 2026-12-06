import { z } from "zod";

export const emailField = z.string().trim().toLowerCase().min(1, "Enter an email").email("Enter a valid email").max(200, "Keep the email under 200 characters");
export const MIN_PASSWORD = 10;
export const passwordField = z.string().min(MIN_PASSWORD, `Use at least ${MIN_PASSWORD} characters`).max(200, "Keep the password under 200 characters");

export const inviteSchema = z.object({
  email: emailField,
  name: z.string().trim().min(1, "Enter a name").max(100, "Keep the name under 100 characters"),
  role: z.enum(["caller", "admin"]),
});
export const passwordSchema = z.object({ userId: z.string().min(1).max(100), password: passwordField });
export const activeSchema = z.object({
  userId: z.string().min(1).max(100), active: z.boolean(), handoverTo: z.string().min(1).max(100).optional(),
});

export type InviteInput = z.infer<typeof inviteSchema>;
export const roleSchema = z.object({ userId: z.string().min(1).max(100), role: z.enum(["caller", "admin"]) });
export const userIdSchema = z.object({ userId: z.string().min(1).max(100) });
