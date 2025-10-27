import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function seedDynamicWorkflows() {
  console.log('🌱 Seeding dynamic workflow fields...\n');

  // 1. Venue Scouting Workflow
  console.log('1️⃣  Creating Venue Scouting Workflow...');
  const venueWorkflow = await prisma.workflow.upsert({
    where: { name: 'Venue Scouting' },
    update: {},
    create: {
      name: 'Venue Scouting',
      description: 'Find and evaluate potential event venues',
      category: 'venue-scouting',
      isActive: true,
    },
  });

  // Add custom fields for venue scouting
  const venueFields = [
    {
      fieldName: 'seatingCapacity',
      fieldLabel: 'Seating Capacity',
      fieldType: 'number',
      isRequired: true,
      validation: { min: 10, max: 10000 },
      helpText: 'Maximum number of guests the venue can accommodate',
      order: 1,
    },
    {
      fieldName: 'cateringOptions',
      fieldLabel: 'Catering Options',
      fieldType: 'multiselect',
      isRequired: true,
      options: ['buffet', 'plated', 'cocktail', 'family-style', 'food-trucks'],
      helpText: 'Available catering service styles',
      order: 2,
    },
    {
      fieldName: 'venueType',
      fieldLabel: 'Venue Type',
      fieldType: 'select',
      isRequired: true,
      options: ['indoor', 'outdoor', 'hybrid'],
      order: 3,
    },
    {
      fieldName: 'parkingSpaces',
      fieldLabel: 'Parking Spaces',
      fieldType: 'number',
      validation: { min: 0 },
      helpText: 'Number of available parking spaces',
      order: 4,
    },
    {
      fieldName: 'hasStage',
      fieldLabel: 'Has Stage/Performance Area',
      fieldType: 'boolean',
      order: 5,
    },
    {
      fieldName: 'hasAV',
      fieldLabel: 'Has A/V Equipment',
      fieldType: 'boolean',
      order: 6,
    },
    {
      fieldName: 'pricePerPerson',
      fieldLabel: 'Price Per Person',
      fieldType: 'number',
      validation: { min: 0 },
      helpText: 'Cost per guest (if applicable)',
      order: 7,
    },
    {
      fieldName: 'venueWebsite',
      fieldLabel: 'Venue Website',
      fieldType: 'url',
      order: 8,
    },
    {
      fieldName: 'availableDate',
      fieldLabel: 'Available Date',
      fieldType: 'date',
      isRequired: true,
      order: 9,
    },
    {
      fieldName: 'notes',
      fieldLabel: 'Additional Notes',
      fieldType: 'textarea',
      helpText: 'Any additional information about the venue',
      order: 10,
    },
  ];

  for (const field of venueFields) {
    await prisma.workflowField.upsert({
      where: {
        workflowId_fieldName: {
          workflowId: venueWorkflow.id,
          fieldName: field.fieldName,
        },
      },
      update: field,
      create: {
        ...field,
        workflowId: venueWorkflow.id,
      },
    });
  }

  console.log(`   ✅ Created ${venueFields.length} fields for Venue Scouting\n`);

  // 2. Guest Invitation Workflow
  console.log('2️⃣  Creating Guest Invitation Workflow...');
  const invitationWorkflow = await prisma.workflow.upsert({
    where: { name: 'Guest Invitations' },
    update: {},
    create: {
      name: 'Guest Invitations',
      description: 'Manage guest invitations and RSVPs',
      category: 'invitations',
      isActive: true,
    },
  });

  const invitationFields = [
    {
      fieldName: 'guestCount',
      fieldLabel: 'Total Guest Count',
      fieldType: 'number',
      isRequired: true,
      validation: { min: 1 },
      order: 1,
    },
    {
      fieldName: 'invitationType',
      fieldLabel: 'Invitation Type',
      fieldType: 'select',
      isRequired: true,
      options: ['digital', 'printed', 'both'],
      order: 2,
    },
    {
      fieldName: 'deliveryMethod',
      fieldLabel: 'Delivery Method',
      fieldType: 'multiselect',
      options: ['email', 'mail', 'hand-delivery', 'evite'],
      order: 3,
    },
    {
      fieldName: 'rsvpDeadline',
      fieldLabel: 'RSVP Deadline',
      fieldType: 'date',
      isRequired: true,
      order: 4,
    },
    {
      fieldName: 'allowPlusOnes',
      fieldLabel: 'Allow Plus Ones',
      fieldType: 'boolean',
      defaultValue: 'false',
      order: 5,
    },
    {
      fieldName: 'mealPreferences',
      fieldLabel: 'Meal Preference Options',
      fieldType: 'multiselect',
      options: ['vegetarian', 'vegan', 'non-vegetarian', 'gluten-free', 'halal', 'kosher'],
      helpText: 'Meal options guests can choose from',
      order: 6,
    },
    {
      fieldName: 'dresscode',
      fieldLabel: 'Dress Code',
      fieldType: 'select',
      options: ['casual', 'business-casual', 'cocktail', 'black-tie', 'white-tie'],
      order: 7,
    },
    {
      fieldName: 'invitationDesigner',
      fieldLabel: 'Invitation Designer',
      fieldType: 'text',
      helpText: 'Name of the designer or company',
      order: 8,
    },
    {
      fieldName: 'designerEmail',
      fieldLabel: 'Designer Email',
      fieldType: 'email',
      order: 9,
    },
    {
      fieldName: 'sendReminders',
      fieldLabel: 'Send RSVP Reminders',
      fieldType: 'boolean',
      defaultValue: 'true',
      order: 10,
    },
  ];

  for (const field of invitationFields) {
    await prisma.workflowField.upsert({
      where: {
        workflowId_fieldName: {
          workflowId: invitationWorkflow.id,
          fieldName: field.fieldName,
        },
      },
      update: field,
      create: {
        ...field,
        workflowId: invitationWorkflow.id,
      },
    });
  }

  console.log(`   ✅ Created ${invitationFields.length} fields for Guest Invitations\n`);

  // 3. Catering Workflow
  console.log('3️⃣  Creating Catering Workflow...');
  const cateringWorkflow = await prisma.workflow.upsert({
    where: { name: 'Catering Services' },
    update: {},
    create: {
      name: 'Catering Services',
      description: 'Coordinate food and beverage services',
      category: 'catering',
      isActive: true,
    },
  });

  const cateringFields = [
    {
      fieldName: 'serviceStyle',
      fieldLabel: 'Service Style',
      fieldType: 'select',
      isRequired: true,
      options: ['buffet', 'plated', 'family-style', 'cocktail', 'stations'],
      order: 1,
    },
    {
      fieldName: 'cuisineType',
      fieldLabel: 'Cuisine Type',
      fieldType: 'multiselect',
      options: ['american', 'italian', 'mexican', 'asian', 'mediterranean', 'fusion', 'other'],
      order: 2,
    },
    {
      fieldName: 'guestCount',
      fieldLabel: 'Number of Guests',
      fieldType: 'number',
      isRequired: true,
      validation: { min: 1 },
      order: 3,
    },
    {
      fieldName: 'dietaryRestrictions',
      fieldLabel: 'Dietary Restrictions',
      fieldType: 'multiselect',
      options: ['vegetarian', 'vegan', 'gluten-free', 'dairy-free', 'nut-free', 'halal', 'kosher'],
      helpText: 'Dietary needs to accommodate',
      order: 4,
    },
    {
      fieldName: 'includeBeverages',
      fieldLabel: 'Include Beverages',
      fieldType: 'boolean',
      defaultValue: 'true',
      order: 5,
    },
    {
      fieldName: 'alcoholicBeverages',
      fieldLabel: 'Include Alcoholic Beverages',
      fieldType: 'boolean',
      order: 6,
    },
    {
      fieldName: 'budgetPerPerson',
      fieldLabel: 'Budget Per Person',
      fieldType: 'number',
      validation: { min: 0 },
      order: 7,
    },
    {
      fieldName: 'tastingDate',
      fieldLabel: 'Tasting Date',
      fieldType: 'date',
      helpText: 'Date for menu tasting',
      order: 8,
    },
    {
      fieldName: 'catererName',
      fieldLabel: 'Caterer Name',
      fieldType: 'text',
      isRequired: true,
      order: 9,
    },
    {
      fieldName: 'catererPhone',
      fieldLabel: 'Caterer Phone',
      fieldType: 'phone',
      order: 10,
    },
    {
      fieldName: 'catererEmail',
      fieldLabel: 'Caterer Email',
      fieldType: 'email',
      order: 11,
    },
    {
      fieldName: 'specialRequests',
      fieldLabel: 'Special Requests',
      fieldType: 'textarea',
      helpText: 'Any special requirements or requests',
      order: 12,
    },
  ];

  for (const field of cateringFields) {
    await prisma.workflowField.upsert({
      where: {
        workflowId_fieldName: {
          workflowId: cateringWorkflow.id,
          fieldName: field.fieldName,
        },
      },
      update: field,
      create: {
        ...field,
        workflowId: cateringWorkflow.id,
      },
    });
  }

  console.log(`   ✅ Created ${cateringFields.length} fields for Catering Services\n`);

  console.log('='.repeat(60));
  console.log('✅ Dynamic Workflow Fields Seeded Successfully!');
  console.log('='.repeat(60));
  console.log('\n📊 Summary:');
  console.log(`   • Venue Scouting: ${venueFields.length} fields`);
  console.log(`   • Guest Invitations: ${invitationFields.length} fields`);
  console.log(`   • Catering Services: ${cateringFields.length} fields`);
  console.log(`   • Total: ${venueFields.length + invitationFields.length + cateringFields.length} fields\n`);
}

seedDynamicWorkflows()
  .catch((error) => {
    console.error('❌ Error seeding dynamic workflows:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
