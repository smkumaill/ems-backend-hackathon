/**
 * Helper script to list all users in the database and get their UUIDs
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function listUsers() {
  console.log('=' .repeat(80));
  console.log('USERS IN DATABASE');
  console.log('=' .repeat(80));
  console.log('');

  const users = await prisma.user.findMany({
    include: {
      organization: true
    },
    orderBy: {
      createdAt: 'desc'
    }
  });

  if (users.length === 0) {
    console.log('No users found in the database.');
    return;
  }

  console.log(`Found ${users.length} user(s):\n`);

  users.forEach((user, index) => {
    console.log(`${index + 1}. ${user.name || 'Unnamed User'}`);
    console.log(`   ID: ${user.id}`);
    console.log(`   Email: ${user.email}`);
    console.log(`   Organization: ${user.organization?.name || 'None'}`);
    console.log(`   Created: ${user.createdAt}`);
    console.log('');
  });

  console.log('=' .repeat(80));
  console.log('Copy the ID of the user you want to use for the import.');
  console.log('=' .repeat(80));
}

async function main() {
  try {
    await listUsers();
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();
