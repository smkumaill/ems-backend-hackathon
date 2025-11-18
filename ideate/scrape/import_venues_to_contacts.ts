/**
 * Import VenueWise venues into the contacts database.
 * 
 * This script reads the scraped venue data CSV and populates the contacts table.
 */

import { PrismaClient } from '@prisma/client';
import * as fs from 'fs';
import * as path from 'path';
import * as readline from 'readline';

const prisma = new PrismaClient();

interface VenueRow {
  name: string;
  chain: string;
  brand: string;
  property_type: string;
  rate: string;
  built: string;
  renovated: string;
  max_capacity: string;
  largest_venue: string;
  guest_rooms: string;
  number_of_venues: string;
  catering: string;
  images: string;
  sub_venues_json: string;
  sub_venues_count: string;
  url: string;
  error?: string;
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    
    if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current.trim());
  
  return result;
}

async function readCsvFile(filePath: string): Promise<VenueRow[]> {
  const fileStream = fs.createReadStream(filePath);
  const rl = readline.createInterface({
    input: fileStream,
    crlfDelay: Infinity
  });

  const rows: VenueRow[] = [];
  let headers: string[] = [];
  let isFirstLine = true;

  for await (const line of rl) {
    if (isFirstLine) {
      headers = parseCsvLine(line);
      isFirstLine = false;
      continue;
    }

    const values = parseCsvLine(line);
    const row: any = {};
    
    headers.forEach((header, index) => {
      row[header] = values[index] || '';
    });
    
    rows.push(row as VenueRow);
  }

  return rows;
}

async function importVenuesToContacts(csvPath: string, userId: string) {
  console.log('=' .repeat(80));
  console.log('IMPORTING VENUES TO CONTACTS');
  console.log('=' .repeat(80));
  console.log(`CSV file: ${csvPath}`);
  console.log(`User ID: ${userId}`);
  console.log('');

  // Read CSV file
  console.log('Reading CSV file...');
  const venues = await readCsvFile(csvPath);
  console.log(`✓ Found ${venues.length} venues in CSV\n`);

  let created = 0;
  let updated = 0;
  let errors = 0;

  for (let i = 0; i < venues.length; i++) {
    const venue = venues[i];
    
    // Skip rows with errors
    if (venue.error) {
      console.log(`⚠️  Skipping venue ${i + 1}: ${venue.name || 'Unknown'} (has error)`);
      errors++;
      continue;
    }

    try {
      console.log(`\nProcessing ${i + 1}/${venues.length}: ${venue.name}`);

      // Check if contact already exists
      const existingContact = await prisma.contact.findFirst({
        where: {
          name: venue.name,
          userId: userId
        },
        include: {
          venueProfile: true
        }
      });

      // Parse catering options
      const cateringOptions: string[] = [];
      if (venue.catering === 'True' || venue.catering === 'true') {
        cateringOptions.push('Food & Beverage');
      }

      // Skip sub-venues parsing (removed to avoid errors)
      let subVenues: any[] = [];

      // Parse images (comma-separated)
      const images = venue.images ? venue.images.split(',').map(img => img.trim()).filter(img => img) : [];

      // Build amenities JSON
      const amenities = {
        chain: venue.chain || undefined,
        brand: venue.brand || undefined,
        rate: venue.rate || undefined,
        built: venue.built || undefined,
        renovated: venue.renovated || undefined,
        largest_venue: venue.largest_venue || undefined,
        guest_rooms: venue.guest_rooms || undefined,
        number_of_venues: venue.number_of_venues || undefined,
        images: images.length > 0 ? images : undefined,
        sub_venues_count: venue.sub_venues_count ? parseInt(venue.sub_venues_count) : undefined,
        sub_venues: subVenues.length > 0 ? subVenues : undefined
      };

      // Remove undefined values
      Object.keys(amenities).forEach(key => {
        if (amenities[key] === undefined) {
          delete amenities[key];
        }
      });

      if (existingContact) {
        // Update existing contact
        console.log(`  → Updating existing contact (ID: ${existingContact.id})`);

        await prisma.contact.update({
          where: { id: existingContact.id },
          data: {
            category: venue.property_type || existingContact.category,
            website: venue.url || existingContact.website,
            venueProfile: existingContact.venueProfile ? {
              update: {
                maxCapacity: venue.max_capacity ? parseInt(venue.max_capacity) : undefined,
                cateringOptions: cateringOptions.length > 0 ? cateringOptions : undefined,
                venueType: venue.property_type || undefined,
                amenities: amenities
              }
            } : {
              create: {
                maxCapacity: venue.max_capacity ? parseInt(venue.max_capacity) : undefined,
                cateringOptions: cateringOptions.length > 0 ? cateringOptions : undefined,
                venueType: venue.property_type || undefined,
                amenities: amenities
              }
            }
          }
        });

        updated++;
        console.log(`  ✓ Updated`);
      } else {
        // Create new contact
        console.log(`  → Creating new contact`);

        await prisma.contact.create({
          data: {
            userId: userId,
            name: venue.name,
            category: venue.property_type || 'venue',
            contactType: 'vendor',
            website: venue.url || '',
            venueProfile: {
              create: {
                maxCapacity: venue.max_capacity ? parseInt(venue.max_capacity) : undefined,
                cateringOptions: cateringOptions.length > 0 ? cateringOptions : undefined,
                venueType: venue.property_type || undefined,
                amenities: amenities
              }
            }
          }
        });

        created++;
        console.log(`  ✓ Created`);
      }
    } catch (error) {
      console.log(`  ✗ Error: ${error.message}`);
      errors++;
    }
  }

  // Print summary
  console.log('\n' + '=' .repeat(80));
  console.log('IMPORT COMPLETE');
  console.log('=' .repeat(80));
  console.log(`Total venues processed: ${venues.length}`);
  console.log(`Created: ${created}`);
  console.log(`Updated: ${updated}`);
  console.log(`Errors: ${errors}`);
  console.log('=' .repeat(80));
}

// Main execution
async function main() {
  // Get arguments from command line
  const csvPath = process.argv[2];
  const userId = process.argv[3];

  if (!csvPath || !userId) {
    console.error('Usage: ts-node import_venues_to_contacts.ts <csv_path> <user_id>');
    console.error('\nExample:');
    console.error('  ts-node import_venues_to_contacts.ts venuewise_venues_complete.csv <your-user-id>');
    process.exit(1);
  }

  // Check if CSV file exists
  if (!fs.existsSync(csvPath)) {
    console.error(`Error: CSV file not found: ${csvPath}`);
    process.exit(1);
  }

  try {
    await importVenuesToContacts(csvPath, userId);
  } catch (error) {
    console.error('Fatal error:', error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();
