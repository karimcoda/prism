import { Router } from "express";
import { z } from "zod";
import { pool } from "../db";
import { asyncHandler, badRequest } from "../errors";
import { requireAuth } from "../middleware/auth";

export const usersRouter = Router();
usersRouter.use(requireAuth);

usersRouter.get(
  "/me",
  asyncHandler(async (req, res) => {
    const result = await pool.query(
      `SELECT u.id, u.email, u.phone, u.display_name, p.theme, p.language,
              p.push_notifications_enabled, p.email_notifications_enabled
       FROM users u
       LEFT JOIN user_preferences p ON p.user_id = u.id
       WHERE u.id = $1`,
      [req.userId]
    );
    const row = result.rows[0];
    res.json({
      id: row.id,
      email: row.email,
      phone: row.phone,
      display_name: row.display_name,
      preferences: {
        theme: row.theme,
        language: row.language,
        push_notifications_enabled: row.push_notifications_enabled,
        email_notifications_enabled: row.email_notifications_enabled,
      },
    });
  })
);

const preferencesSchema = z.object({
  theme: z.enum(["dark", "light"]).optional(),
  language: z.string().min(2).max(5).optional(),
  push_notifications_enabled: z.boolean().optional(),
  email_notifications_enabled: z.boolean().optional(),
});

usersRouter.patch(
  "/me/preferences",
  asyncHandler(async (req, res) => {
    const parsed = preferencesSchema.safeParse(req.body);
    if (!parsed.success) throw badRequest("بيانات التفضيلات غير صحيحة");

    const fields = parsed.data;
    const setClauses: string[] = [];
    const values: unknown[] = [];
    for (const [key, value] of Object.entries(fields)) {
      values.push(value);
      setClauses.push(`${key} = $${values.length}`);
    }
    if (setClauses.length === 0) {
      res.status(204).end();
      return;
    }
    values.push(req.userId);
    await pool.query(
      `UPDATE user_preferences SET ${setClauses.join(", ")}, updated_at = now() WHERE user_id = $${values.length}`,
      values
    );
    res.status(204).end();
  })
);
