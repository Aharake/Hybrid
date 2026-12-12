import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { requireUser } from '../lib/requireUser.js';
import { lookupBarcode, searchFoods } from '../lib/foodSources.js';
import { photoLoggingConfigured, readMealPhoto } from '../lib/foodPhoto.js';

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const meal = z.enum(['breakfast', 'lunch', 'dinner', 'snack']);

const foodLogSchema = z.object({
  day,
  meal,
  name: z.string().trim().min(1).max(120),
  brand: z.string().trim().max(80).nullable().optional(),
  amount: z.string().trim().min(1).max(60),
  grams: z.number().min(0).max(5000).nullable().optional(),
  kcal: z.number().min(0).max(10000),
  protein: z.number().min(0).max(1000),
  carbs: z.number().min(0).max(1000),
  fat: z.number().min(0).max(1000),
  source: z.string().max(20).nullable().optional(),
  sourceId: z.string().max(80).nullable().optional(),
});

const rangeSchema = z.object({ from: day, to: day });

// Each photo costs money, so every account gets a daily allowance. (Counted in memory:
// it starts again when the server restarts.)
const PHOTOS_PER_DAY = 20;
const photoCounts = new Map<string, { day: string; used: number }>();

export async function foodRoutes(app: FastifyInstance) {
  /* ---------------------------------------------------------- food database */

  app.get('/foods/search', async (request, reply) => {
    const user = await requireUser(request, reply);
    if (!user) return;
    const q = z.object({ q: z.string().max(80), filter: z.enum(['all', 'generic', 'brand', 'restaurant']).optional() }).safeParse(request.query);
    if (!q.success) {
      reply.code(400).send({ error: q.error.flatten() });
      return;
    }
    reply.send(await searchFoods(q.data.q, q.data.filter ?? 'all'));
  });

  app.get('/foods/barcode/:code', async (request, reply) => {
    const user = await requireUser(request, reply);
    if (!user) return;
    const { code } = request.params as { code: string };
    const item = await lookupBarcode(String(code));
    if (!item) {
      reply.code(404).send({ error: 'Not found' });
      return;
    }
    reply.send(item);
  });

  // A meal photo → the foods on it, for the person to check before logging.
  app.post('/foods/photo', { bodyLimit: 8 * 1024 * 1024 }, async (request, reply) => {
    const user = await requireUser(request, reply);
    if (!user) return;
    if (!photoLoggingConfigured()) {
      reply.code(503).send({ error: 'Photo logging is not switched on yet.' });
      return;
    }
    const body = z.object({ image: z.string().min(100).max(7_000_000) }).safeParse(request.body);
    if (!body.success) {
      reply.code(400).send({ error: 'That photo could not be read. Try another one.' });
      return;
    }
    const today = new Date().toISOString().slice(0, 10);
    const count = photoCounts.get(user.id);
    const used = count?.day === today ? count.used : 0;
    if (used >= PHOTOS_PER_DAY) {
      reply.code(429).send({ error: 'You have used all your photos for today. Search or quick add still work.' });
      return;
    }
    photoCounts.set(user.id, { day: today, used: used + 1 });
    try {
      reply.send({ foods: await readMealPhoto(body.data.image) });
    } catch (err) {
      request.log.error(err, 'meal photo failed');
      reply.code(502).send({ error: 'Could not read that photo just now. Try again in a moment.' });
    }
  });

  /* ---------------------------------------------------------------- food log */

  app.get('/food-logs', async (request, reply) => {
    const user = await requireUser(request, reply);
    if (!user) return;
    const q = z.object({ day }).safeParse(request.query);
    if (!q.success) {
      reply.code(400).send({ error: q.error.flatten() });
      return;
    }
    const [logs, water] = await Promise.all([
      prisma.foodLog.findMany({ where: { userId: user.id, day: q.data.day }, orderBy: { createdAt: 'asc' } }),
      prisma.waterLog.findUnique({ where: { userId_day: { userId: user.id, day: q.data.day } } }),
    ]);
    reply.send({ logs, waterMl: water?.ml ?? 0 });
  });

  // Totals per day, for the food calendar and the stats blocks.
  app.get('/food-logs/summary', async (request, reply) => {
    const user = await requireUser(request, reply);
    if (!user) return;
    const q = rangeSchema.safeParse(request.query);
    if (!q.success) {
      reply.code(400).send({ error: q.error.flatten() });
      return;
    }
    const where = { userId: user.id, day: { gte: q.data.from, lte: q.data.to } };
    const [grouped, water] = await Promise.all([
      prisma.foodLog.groupBy({ by: ['day'], where, _sum: { kcal: true, protein: true, carbs: true, fat: true } }),
      prisma.waterLog.findMany({ where }),
    ]);
    const waterByDay = new Map(water.map((w) => [w.day, w.ml]));
    const days = grouped.map((g) => ({
      day: g.day,
      kcal: Math.round(g._sum.kcal ?? 0),
      protein: Math.round(g._sum.protein ?? 0),
      carbs: Math.round(g._sum.carbs ?? 0),
      fat: Math.round(g._sum.fat ?? 0),
      waterMl: waterByDay.get(g.day) ?? 0,
    }));
    water.forEach((w) => {
      if (!days.some((d) => d.day === w.day)) days.push({ day: w.day, kcal: 0, protein: 0, carbs: 0, fat: 0, waterMl: w.ml });
    });
    reply.send(days.sort((a, b) => a.day.localeCompare(b.day)));
  });

  app.post('/food-logs', async (request, reply) => {
    const user = await requireUser(request, reply);
    if (!user) return;
    const parsed = foodLogSchema.safeParse(request.body);
    if (!parsed.success) {
      reply.code(400).send({ error: parsed.error.flatten() });
      return;
    }
    const log = await prisma.foodLog.create({ data: { userId: user.id, ...parsed.data } });
    reply.send(log);
  });

  // Change the portion (or meal) of something already logged.
  app.patch('/food-logs/:id', async (request, reply) => {
    const user = await requireUser(request, reply);
    if (!user) return;
    const { id } = request.params as { id: string };
    const parsed = foodLogSchema.pick({ meal: true, amount: true, grams: true, kcal: true, protein: true, carbs: true, fat: true }).partial().safeParse(request.body);
    if (!parsed.success) {
      reply.code(400).send({ error: parsed.error.flatten() });
      return;
    }
    await prisma.foodLog.updateMany({ where: { id, userId: user.id }, data: parsed.data });
    const log = await prisma.foodLog.findFirst({ where: { id, userId: user.id } });
    if (!log) {
      reply.code(404).send({ error: 'Not found' });
      return;
    }
    reply.send(log);
  });

  app.delete('/food-logs/:id', async (request, reply) => {
    const user = await requireUser(request, reply);
    if (!user) return;
    const { id } = request.params as { id: string };
    await prisma.foodLog.deleteMany({ where: { id, userId: user.id } });
    reply.send({ ok: true });
  });

  /* ------------------------------------------------------------------- water */

  app.put('/water', async (request, reply) => {
    const user = await requireUser(request, reply);
    if (!user) return;
    const parsed = z.object({ day, ml: z.number().int().min(0).max(20000) }).safeParse(request.body);
    if (!parsed.success) {
      reply.code(400).send({ error: parsed.error.flatten() });
      return;
    }
    const { day: d, ml } = parsed.data;
    const row = await prisma.waterLog.upsert({ where: { userId_day: { userId: user.id, day: d } }, create: { userId: user.id, day: d, ml }, update: { ml } });
    reply.send(row);
  });

  /* ------------------------------------------------------------- body weight */

  app.get('/body-weight', async (request, reply) => {
    const user = await requireUser(request, reply);
    if (!user) return;
    const q = rangeSchema.safeParse(request.query);
    if (!q.success) {
      reply.code(400).send({ error: q.error.flatten() });
      return;
    }
    reply.send(await prisma.bodyWeight.findMany({ where: { userId: user.id, day: { gte: q.data.from, lte: q.data.to } }, orderBy: { day: 'asc' } }));
  });

  app.put('/body-weight', async (request, reply) => {
    const user = await requireUser(request, reply);
    if (!user) return;
    const parsed = z.object({ day, kg: z.number().min(20).max(400) }).safeParse(request.body);
    if (!parsed.success) {
      reply.code(400).send({ error: parsed.error.flatten() });
      return;
    }
    const { day: d, kg } = parsed.data;
    reply.send(await prisma.bodyWeight.upsert({ where: { userId_day: { userId: user.id, day: d } }, create: { userId: user.id, day: d, kg }, update: { kg } }));
  });

  /* -------------------------------------------------- favourites / my foods */

  app.get('/saved-foods', async (request, reply) => {
    const user = await requireUser(request, reply);
    if (!user) return;
    reply.send(await prisma.savedFood.findMany({ where: { userId: user.id }, orderBy: { createdAt: 'desc' } }));
  });

  app.put('/saved-foods', async (request, reply) => {
    const user = await requireUser(request, reply);
    if (!user) return;
    const parsed = z.object({ kind: z.enum(['favourite', 'custom', 'meal', 'recipe']), key: z.string().min(1).max(160), food: z.record(z.string(), z.any()) }).safeParse(request.body);
    if (!parsed.success) {
      reply.code(400).send({ error: parsed.error.flatten() });
      return;
    }
    const { kind, key, food } = parsed.data;
    const foodJson = food as Prisma.InputJsonValue;
    reply.send(
      await prisma.savedFood.upsert({
        where: { userId_kind_key: { userId: user.id, kind, key } },
        create: { userId: user.id, kind, key, food: foodJson },
        update: { food: foodJson },
      }),
    );
  });

  app.delete('/saved-foods/:id', async (request, reply) => {
    const user = await requireUser(request, reply);
    if (!user) return;
    const { id } = request.params as { id: string };
    await prisma.savedFood.deleteMany({ where: { id, userId: user.id } });
    reply.send({ ok: true });
  });
}
