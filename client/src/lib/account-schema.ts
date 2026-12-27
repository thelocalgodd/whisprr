import { z } from "zod";

// The server applies the same rules.
export const usernameSchema = z
  .string()
  .regex(
    /^[A-Za-z0-9_-]{3,30}$/,
    "Use 3 to 30 letters, digits, hyphens or underscores."
  );

export const newPasswordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters.")
  .max(72, "Password must be 72 characters or fewer.");
