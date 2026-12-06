import { z } from "zod";
import { emailField, passwordField } from "@/features/callers/schema";

export const signInSchema = z.object({ email: emailField, password: z.string().min(1, "Enter your password") });
export const requestResetSchema = z.object({ email: emailField });
export const newPasswordSchema = z.object({ password: passwordField });
