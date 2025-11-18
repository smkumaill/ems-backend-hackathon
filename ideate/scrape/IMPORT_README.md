# Import VenueWise Venues to Contacts Database

This guide explains how to import the scraped venue data into your contacts database.

## Overview

The import script maps the scraped venue data to your existing `Contact` and `VenueProfile` models:

### Field Mapping

#### Contact Model
- `name` ← venue name
- `category` ← property_type (e.g., "Hotels", "Bars / Clubs / Lounges")
- `contactType` ← "vendor" (all venues are vendors)
- `website` ← venue URL from VenueWise
- `address`, `phone`, `email` ← Not available in scraped data (set to null)
- `stars`, `reviews` ← Default to 0

#### VenueProfile Model
- `maxCapacity` ← max_capacity from scraped data
- `cateringOptions` ← ["Food & Beverage"] if catering is True
- `venueType` ← property_type
- `amenities` (JSON) ← Stores all additional venue details:
  - `chain` ← Chain name
  - `brand` ← Brand name
  - `rate` ← Rate information
  - `built` ← Year built
  - `renovated` ← Year renovated
  - `largest_venue` ← Largest venue size
  - `guest_rooms` ← Number of guest rooms
  - `number_of_venues` ← Number of sub-venues
  - `images` ← Array of image URLs
  - `sub_venues_count` ← Count of sub-venues
  - `sub_venues` ← Array of sub-venue details (name, type, capacities, URL)

## Prerequisites

1. **Install Prisma Client**:
   ```bash
   cd /Users/muhammadkumail/Documents/EMS/app/backend
   npm install
   npx prisma generate
   ```

2. **Install Python Prisma Client**:
   ```bash
   pip install prisma
   prisma generate
   ```

3. **Ensure you have the CSV file**:
   - `venuewise_venues_complete.csv` (main venues data)
   - `venuewise_sub_venues.csv` (sub-venues data - optional)

## Step-by-Step Import Process

### Step 1: Get Your User ID

Run the helper script to list all users and get your user ID:

```bash
cd /Users/muhammadkumail/Documents/EMS/app/backend
python ideate/scrape/get_user_id.py
```

This will display all users with their IDs. Copy the ID you want to use.

### Step 2: Run the Import Script

```bash
python ideate/scrape/import_venues_to_contacts.py
```

The script will prompt you for:
1. **User ID**: Paste the UUID you copied from Step 1
2. **CSV Path**: Press Enter to use the default `venuewise_venues_complete.csv` or provide a custom path
3. **Confirmation**: Type `yes` to proceed

### Example Output

```
================================================================================
VENUEWISE VENUES IMPORT TO CONTACTS
================================================================================

This script will import scraped venues into your contacts database.

Please provide the following information:

Enter your user ID (UUID): 550e8400-e29b-41d4-a716-446655440000

Enter CSV file path (default: venuewise_venues_complete.csv): 

================================================================================
IMPORT CONFIGURATION
================================================================================
User ID: 550e8400-e29b-41d4-a716-446655440000
CSV Path: venuewise_venues_complete.csv

Proceed with import? (yes/no): yes

================================================================================
STARTING IMPORT
================================================================================

Reading CSV from: venuewise_venues_complete.csv
Found 32 venues to import
✓ Found user: user@example.com
  ✓ Created: 1920 Bar Dubai
  ✓ Created: Address Dubai Marina
  ✓ Created: Andaz Dubai The Palm
  ...

================================================================================
IMPORT SUMMARY
================================================================================
✓ Created: 32 contacts
✓ Updated: 0 contacts
❌ Errors: 0
Total processed: 32/32
```

## Features

### Duplicate Prevention
- The script checks for existing contacts by name and userId
- If a contact exists, it updates the record instead of creating a duplicate
- Venue profiles are also updated if they exist

### Data Validation
- Skips venues without names
- Handles missing or null values gracefully
- Converts data types appropriately (strings to integers, booleans, etc.)

### Error Handling
- Continues processing even if one venue fails
- Reports all errors at the end with a summary

## Verifying the Import

After import, you can verify the data in your database:

### Using Prisma Studio
```bash
npx prisma studio
```

### Using SQL
```sql
-- Count imported contacts
SELECT COUNT(*) FROM contacts WHERE "contactType" = 'vendor';

-- View venue profiles
SELECT c.name, vp."maxCapacity", vp."venueType", vp.amenities
FROM contacts c
LEFT JOIN venue_profiles vp ON c.id = vp."contactId"
WHERE c."contactType" = 'vendor';

-- Check sub-venues data
SELECT 
  c.name, 
  vp.amenities->>'sub_venues_count' as sub_venues_count,
  jsonb_array_length(vp.amenities->'sub_venues') as actual_sub_venues
FROM contacts c
LEFT JOIN venue_profiles vp ON c.id = vp."contactId"
WHERE vp.amenities->>'sub_venues_count' != '0';
```

## Accessing Venue Data in Your App

Once imported, you can query the data like this:

```typescript
// Get all venue contacts with profiles
const venues = await prisma.contact.findMany({
  where: {
    contactType: 'vendor',
    userId: userId
  },
  include: {
    venueProfile: true
  }
});

// Access amenities (sub-venues, images, etc.)
for (const venue of venues) {
  console.log(venue.name);
  
  if (venue.venueProfile?.amenities) {
    const amenities = venue.venueProfile.amenities as any;
    
    console.log(`Chain: ${amenities.chain}`);
    console.log(`Images: ${amenities.images?.length} images`);
    console.log(`Sub-venues: ${amenities.sub_venues?.length} sub-venues`);
    
    // Access sub-venues
    amenities.sub_venues?.forEach((subVenue: any) => {
      console.log(`  - ${subVenue.venue_name}: ${subVenue.standing_capacity} standing, ${subVenue.seating_capacity} seating`);
    });
  }
}
```

## Troubleshooting

### "Module not found: prisma"
```bash
pip install prisma
prisma generate
```

### "User with ID ... not found"
- Run `get_user_id.py` to get a valid user ID
- Make sure you're connected to the correct database

### "CSV file not found"
- Check that you're in the correct directory
- Verify the CSV filename matches exactly
- Use absolute path if needed

### Database connection errors
- Check your `.env` file has the correct `DATABASE_URL`
- Ensure PostgreSQL is running
- Verify network connectivity

## Next Steps

After importing:

1. **Update Contact Details**: Add missing phone numbers, emails, addresses manually
2. **Add Custom Fields**: If you need more fields, update the schema:
   ```prisma
   model VenueProfile {
     // ... existing fields
     customField String?
   }
   ```
   Then run:
   ```bash
   npx prisma migrate dev --name add_custom_field
   ```

3. **Create API Endpoints**: Expose venue data through your API
4. **Build UI**: Create frontend components to display venue information

## Files

- `import_venues_to_contacts.py` - Main import script
- `get_user_id.py` - Helper to find your user ID
- `venuewise_venues_complete.csv` - Scraped venue data
- `venuewise_sub_venues.csv` - Separate sub-venues data (reference only)

## Support

If you encounter issues:
1. Check the error messages in the terminal
2. Verify your database schema is up to date (`npx prisma migrate dev`)
3. Ensure all dependencies are installed
4. Check the CSV file format is correct
