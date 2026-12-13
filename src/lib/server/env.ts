import "server-only";
import { z } from "zod";
const schema = z
  .object({
    ANYTHINK_PROJECT_ID: z.string().regex(/^\d+$/),
    ANYTHINK_API_KEY: z.string().min(16),
    ANYTHINK_API_ORIGIN: z
      .enum(["https://api.my.anythink.cloud", "https://api.uk01-lon.anythink.cloud"])
      .default("https://api.my.anythink.cloud"),
    APP_ORIGIN: z.string().url().default("http://localhost:3000"),
    APP_READ_ONLY: z.enum(["true", "false"]).default("true"),
    OPERATOR_PASSWORD: z.string().min(24).optional(),
    SESSION_SECRET: z.string().min(32).optional(),
  })
  .superRefine((v, ctx) => {
    if (v.APP_READ_ONLY === "false" && (!v.OPERATOR_PASSWORD || !v.SESSION_SECRET))
      ctx.addIssue({ code: "custom", message: "Write mode requires operator credentials" });
  });
export function getEnv() {
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) throw new Error("CONFIGURATION_REQUIRED");
  return parsed.data;
}
