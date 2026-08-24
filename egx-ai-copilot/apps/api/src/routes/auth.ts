import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { pool } from "../db";
import { asyncHandler, badRequest, conflict, unauthorized } from "../errors";
import { signAccessToken, signRefreshToken, verifyRefreshToken } from "../auth/tokens";

export const authRouter = Router();

const registerSchema = z
  .object({
    email: z.string().email().optional(),
    phone: z.string().min(8).optional(),
    password: z.string().min(8),
    display_name: z.string().min(1).max(100).optional(),
  })
  .refine((data) => data.email || data.phone, {
    message: "لازم إيميل أو رقم موبايل",
  });

authRouter.post(
  "/register",
  asyncHandler(async (req, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      throw badRequest("بيانات التسجيل غير صحيحة");
    }
    const { email, phone, password, display_name } = parsed.data;

    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      const existing = await client.query(
        "SELECT id FROM users WHERE (email IS NOT NULL AND email = $1) OR (phone IS NOT NULL AND phone = $2)",
        [email ?? null, phone ?? null]
      );
      if ((existing.rowCount ?? 0) > 0) {
        throw conflict("فيه حساب مسجل بنفس الإيميل أو الموبايل بالفعل");
      }

      const passwordHash = await bcrypt.hash(password, 10);
      const userResult = await client.query(
        `INSERT INTO users (email, phone, password_hash, display_name)
         VALUES ($1, $2, $3, $4) RETURNING id`,
        [email ?? null, phone ?? null, passwordHash, display_name ?? null]
      );
      const userId = userResult.rows[0].id as string;

      await client.query("INSERT INTO user_preferences (user_id) VALUES ($1)", [userId]);
      await client.query("INSERT INTO portfolios (user_id) VALUES ($1)", [userId]);
      await client.query("INSERT INTO watchlists (user_id) VALUES ($1)", [userId]);

      await client.query("COMMIT");

      res.status(201).json({
        access_token: signAccessToken(userId),
        refresh_token: signRefreshToken(userId),
      });
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  })
);

const loginSchema = z.object({
  email: z.string().email().optional(),
  phone: z.string().optional(),
  password: z.string(),
});

authRouter.post(
  "/login",
  asyncHandler(async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) throw badRequest("بيانات الدخول غير صحيحة");
    const { email, phone, password } = parsed.data;
    if (!email && !phone) throw badRequest("لازم إيميل أو رقم موبايل");

    const result = await pool.query(
      "SELECT id, password_hash FROM users WHERE (email = $1 OR phone = $2) AND is_active = true",
      [email ?? null, phone ?? null]
    );
    const user = result.rows[0];
    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      throw unauthorized("الإيميل/الموبايل أو كلمة السر غلط");
    }

    res.json({
      access_token: signAccessToken(user.id),
      refresh_token: signRefreshToken(user.id),
    });
  })
);

authRouter.post(
  "/refresh",
  asyncHandler(async (req, res) => {
    const { refresh_token } = req.body ?? {};
    if (typeof refresh_token !== "string") throw badRequest("refresh_token مطلوب");
    try {
      const payload = verifyRefreshToken(refresh_token);
      res.json({ access_token: signAccessToken(payload.sub) });
    } catch {
      throw unauthorized("جلسة الدخول منتهية، سجل دخول تاني");
    }
  })
);

