import { PrismaClient } from '@prisma/client';
import { seedDemoData } from '../src/seed-data.js';

const prisma = new PrismaClient();

async function main() {
  const seeded = await seedDemoData(prisma);
  console.log(seeded ? 'Seeded demo data.' : 'Seed skipped (data exists).');
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
