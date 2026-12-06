import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { requireUser } from '../lib/requireUser.js';

const exerciseSchema = z.object({
  name: z.string(),
  group: z.string(),
  sets: z.number().int(),
  previous: z.number().nullable().optional(),
});

const sessionSchema = z.object({
  key: z.string(),
  day: z.string(),
  duration: z.number().int(),
  // Older app versions don't send it; a missing value means "not paused".
  paused: z.boolean().optional(),
  exercises: z.array(exerciseSchema),
});

const runDaySchema = z.object({
  day: z.string(),
  type: z.string(),
  distance: z.number(),
  duration: z.number(),
  pace: z.string(),
  zoneTag: z.string(),
  zoneDetail: z.string(),
  effort: z.string(),
  paused: z.boolean().optional(),
});

const programSchema = z.object({
  split: z.string(),
  sessions: z.array(sessionSchema),
  runDays: z.array(runDaySchema).nullable().optional(),
});

// Exercises come back in the order the person arranged them (id breaks ties for
// rows saved before positions existed, which all have position 0).
const SESSIONS_WITH_ORDERED_EXERCISES = {
  sessions: { include: { exercises: { orderBy: [{ position: 'asc' as const }, { id: 'asc' as const }] } } },
};

export async function programRoutes(app: FastifyInstance) {
  app.get('/program', async (request, reply) => {
    const user = await requireUser(request, reply);
    if (!user) return;
    const program = await prisma.program.findUnique({
      where: { userId: user.id },
      include: SESSIONS_WITH_ORDERED_EXERCISES,
    });
    reply.send(program);
  });

  // Full replace — simplest correct semantics for a "client owns the whole
  // program" sync model. Swap/add/delete exercise on the client all just PUT
  // the updated program back rather than needing separate fine-grained routes.
  app.put('/program', async (request, reply) => {
    const user = await requireUser(request, reply);
    if (!user) return;
    const parsed = programSchema.safeParse(request.body);
    if (!parsed.success) {
      reply.code(400).send({ error: parsed.error.flatten() });
      return;
    }
    const { split, sessions, runDays } = parsed.data;
    const runDaysValue = runDays === null ? Prisma.JsonNull : runDays;

    const program = await prisma.$transaction(async (tx) => {
      const existing = await tx.program.findUnique({ where: { userId: user.id } });

      const programRecord = existing
        ? await tx.program.update({ where: { id: existing.id }, data: { split, runDays: runDaysValue } })
        : await tx.program.create({ data: { userId: user.id, split, runDays: runDaysValue } });

      if (existing) {
        await tx.trainingSession.deleteMany({ where: { programId: existing.id } });
      }

      for (const s of sessions) {
        await tx.trainingSession.create({
          data: {
            programId: programRecord.id,
            key: s.key,
            day: s.day,
            duration: s.duration,
            paused: s.paused ?? false,
            // The array order is the order the person arranged them in.
            exercises: { create: s.exercises.map((e, position) => ({ ...e, position })) },
          },
        });
      }

      return tx.program.findUniqueOrThrow({
        where: { id: programRecord.id },
        include: SESSIONS_WITH_ORDERED_EXERCISES,
      });
    });

    reply.send(program);
  });
}
