import { PrismaClient } from '@prisma/client';

// One client per process. Creating a client per route file opens extra
// connection pools and exhausts Supabase's connection limit.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const db = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = db;
