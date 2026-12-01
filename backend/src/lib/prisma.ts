import { PrismaClient } from '@prisma/client';

declare global {
  // eslint-disable-next-line no-var
  var __makkalavaiPrisma: PrismaClient | undefined;
}

export const prisma =
  global.__makkalavaiPrisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  global.__makkalavaiPrisma = prisma;
}
