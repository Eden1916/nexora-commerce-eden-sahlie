/**
 * Database seed for Nexora Commerce.
 *
 * Run from the server/ folder:  npm run seed
 *
 * - Creates the product categories (safe to run many times: upsert by name).
 * - Creates one ADMIN user if ADMIN_PASSWORD is set in .env (upsert by email).
 */
require('dotenv').config();

const { PrismaPg } = require('@prisma/adapter-pg');
const { PrismaClient } = require('../generated/prisma');

let bcrypt;
try {
  bcrypt = require('bcrypt');
} catch (err) {
  bcrypt = require('bcryptjs');
}

const SALT_ROUNDS = 10; // keep equal to the value used in the register controller

const CATEGORIES = [
  'Electronics',
  'Fashion',
  'Home',
  'Books',
  'Beauty',
  'Sports',
  'Toys & Games',
  'Groceries',
];

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL is not set. Check your .env file.');
  process.exit(1);
}

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

async function seedCategories() {
  let created = 0;
  for (const name of CATEGORIES) {
    const existing = await prisma.category.findUnique({ where: { name } });
    if (!existing) {
      await prisma.category.create({ data: { name } });
      created += 1;
    }
  }
  console.log(
    `Categories: ${created} created, ${CATEGORIES.length - created} already existed.`
  );
}

async function seedAdmin() {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  const name = process.env.ADMIN_NAME || 'Administrator';

  if (!email || !password) {
    console.log('Admin: skipped (set ADMIN_EMAIL and ADMIN_PASSWORD in .env to create one).');
    return;
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    if (existing.role !== 'ADMIN') {
      await prisma.user.update({ where: { email }, data: { role: 'ADMIN' } });
      console.log(`Admin: existing user ${email} was promoted to ADMIN (password unchanged).`);
    } else {
      console.log(`Admin: ${email} already exists (nothing changed).`);
    }
    return;
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  await prisma.user.create({
    data: { name, email, passwordHash, role: 'ADMIN' },
  });
  console.log(`Admin: created ${email}.`);
}

async function main() {
  await seedCategories();
  await seedAdmin();
}

main()
  .then(async () => {
    await prisma.$disconnect();
    console.log('Seed finished.');
  })
  .catch(async (err) => {
    console.error('Seed failed:', err);
    await prisma.$disconnect();
    process.exit(1);
  });