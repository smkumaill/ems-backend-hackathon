# Import VenueWise Venues to Contacts Database

This guide explains how to import the scraped venue data into your contacts database.

## Overview

The import script maps the scraped venue data to your existing `Contact` and `VenueProfile` models using TypeScript and Prisma.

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
  - `number_of_venues` ← Number of venues
  - `images[]` ← Array of image URLs
  - `sub_venues_count` ← Number of sub-venues
  - `sub_venues[]` ← Array of sub-venue details

## Prerequisites

1. **PostgreSQL Database Running**: Ensure your database is accessible
2. **Prisma Already Installed**: Already installed via npm in this NestJS project
3. **Database Connection**: Verify your `.env` file has the correct `DATABASE_URL`
   ```
   DATABASE_URL="postgresql://user:password@localhost:5432/ems_db"
   ```

4. **TypeScript Runtime**: Ensure you can run TypeScript files
   ```bash
   # Install ts-node globally if needed
   npm install -g ts-node
   # Or use npx: npx ts-node
   ```

## Step-by-Step Import Process

### Step 1: Get Your User ID

First, you need to find your user ID from the database:

```bash
cd /Users/muhammadkumail/Documents/EMS/app/backend
npx ts-node ideate/scrape/get_user_id.ts
```

This will display all users in the database with their IDs. Copy the ID of the user you want to associate with the imported venues.

**Example output:**
```
================================================================================
USERS IN DATABASE
================================================================================

Found 1 user(s):

1. John Doe
   ID: a1b2c3d4-e5f6-7890-abcd-ef1234567890
   Email: john@example.com
   Organization: My Company
   Created: 2024-01-15T10:30:00.000Z

================================================================================
Copy the ID of the user you want to use for the import.
================================================================================
```

### Step 2: Run the Import Script

Once you have your user ID, run the import script:

```bash
npx ts-node ideate/scrape/import_venues_to_contacts.ts ideate/scrape/venuewise_venues_complete.csv <YOUR-USER-ID>
```

**Replace `<YOUR-USER-ID>`** with the actual UUID you copied from Step 1.

**Example:**
```bash
npx ts-node ideate/scrape/import_venues_to_contacts.ts ideate/scrape/venuewise_venues_complete.csv a1b2c3d4-e5f6-7890-abcd-ef1234567890
```

### Step 3: Review the Import Results

The script will display progress for each venue:

```
================================================================================
IMPORTING VENUES TO CONTACTS
================================================================================
CSV file: ideate/scrape/venuewise_venues_complete.csv
User ID: a1b2c3d4-e5f6-7890-abcd-ef1234567890

Reading CSV file...
✓ Found 34 venues in CSV

Processing 1/34: 1920 Bar Dubai
  → Creating new contact
  ✓ Created

Processing 2/34: Address Downtown
  → Creating new contact
  ✓ Created

...

================================================================================
IMPORT COMPLETE
================================================================================
Total venues processed: 34
Created: 30
Updated: 2
Errors: 2
================================================================================
```

## What the Script Does

1. **Reads CSV**: Parses the `venuewise_venues_complete.csv` file
2. **Checks for Duplicates**: Looks for existing contacts with the same name and userId
3. **Creates/Updates Contacts**: 
   - If contact doesn't exist: Creates new contact with venue profile
   - If contact exists: Updates the contact and venue profile data
4. **Stores Additional Data**: Saves images, sub-venues, and other metadata in the `amenities` JSON field
5. **Reports Progress**: Shows what's happening for each venue and provides a summary at the end

## Verifying the Import

### Check Contacts in the Database

You can verify the imported data using Prisma Studio:

```bash
npx prisma studio
```

Or query the database directly:

```sql
-- View imported contacts
SELECT 
  c.id,
  c.name,
  c.category,
  c.website,
  vp.max_capacity,
  vp.catering_options,
  vp.amenities->>'chain' as chain,
  vp.amenities->>'brand' as brand
FROM contacts c
LEFT JOIN venue_profiles vp ON vp.contact_id = c.id
WHERE c.contact_type = 'vendor'
ORDER BY c.created_at DESC
LIMIT 10;
```

### Check Sub-Venues Data

```sql
-- View venues with sub-venues
SELECT 
  c.name as venue_name,
  vp.amenities->>'sub_venues_count' as sub_venues_count,
  vp.amenities->'sub_venues' as sub_venues_data
FROM contacts c
LEFT JOIN venue_profiles vp ON vp.contact_id = c.id
WHERE vp.amenities ? 'sub_venues'
ORDER BY (vp.amenities->>'sub_venues_count')::int DESC;
```

### Check Images

```sql
-- View venues with images
SELECT 
  c.name as venue_name,
  jsonb_array_length(vp.amenities->'images') as image_count,
  vp.amenities->'images'->0 as first_image
FROM contacts c
LEFT JOIN venue_profiles vp ON vp.contact_id = c.id
WHERE vp.amenities ? 'images'
ORDER BY jsonb_array_length(vp.amenities->'images') DESC
LIMIT 10;
```

## Troubleshooting

### Issue: "Cannot find module '@prisma/client'"

**Solution:** Generate the Prisma client:
```bash
npx prisma generate
```

### Issue: "Database connection failed"

**Solution:** Check your `.env` file and ensure PostgreSQL is running:
```bash
# Check if PostgreSQL is running
pg_isready

# Or on macOS
brew services list | grep postgresql
```

### Issue: "User ID not found"

**Solution:** Make sure you copied the correct UUID from the `get_user_id.ts` output. The ID should be a valid UUID format like: `a1b2c3d4-e5f6-7890-abcd-ef1234567890`

### Issue: "CSV file not found"

**Solution:** Make sure you're running the command from the backend root directory and the CSV file exists:
```bash
cd /Users/muhammadkumail/Documents/EMS/app/backend
ls -la ideate/scrape/venuewise_venues_complete.csv
```

### Issue: Duplicate contacts created

**Solution:** The script checks for duplicates by name and userId. If you see duplicates, they may have slightly different names or belong to different users.

## Field Details

### Category Values
The `category` field comes from `property_type` in the scraped data. Common values include:
- Hotels
- Bars / Clubs / Lounges
- Restaurants
- Event Spaces
- Conference Centers
- etc.

### Catering Options
If a venue has "Food & Beverage" mentioned on its page, the script sets:
```json
cateringOptions: ["Food & Beverage"]
```

### Amenities JSON Structure
Example of the amenities field:
```json
{
  "chain": "Marriott",
  "brand": "JW Marriott",
  "rate": "5 Star",
  "built": "2010",
  "renovated": "2020",
  "largest_venue": "500",
  "guest_rooms": "365",
  "number_of_venues": "12",
  "images": [
    "https://venuewise.com/images/venue1.jpg",
    "https://venuewise.com/images/venue2.jpg"
  ],
  "sub_venues_count": 2,
  "sub_venues": [
    {
      "venue_type": "Bar/Club/Lounge",
      "venue_name": "Sky Lounge",
      "standing_capacity": "150",
      "seating_capacity": "80",
      "venue_url": "https://venuewise.com/venue/sky-lounge"
    }
  ]
}
```

## Next Steps

After importing the venues:

1. **Review the data** in Prisma Studio or your frontend
2. **Test the contacts** functionality in your application
3. **Update additional fields** manually if needed (phone, email, address, etc.)
4. **Consider adding tags or categories** to organize the venues better

## Files Overview

- `import_venues_to_contacts.ts` - Main import script (TypeScript)
- `get_user_id.ts` - Helper script to list users
- `venuewise_venues_complete.csv` - Main venues data
- `venuewise_sub_venues.csv` - Flattened sub-venues data (reference only)
- `IMPORT_README.md` - This documentation

## Support

If you encounter any issues:
1. Check the error messages in the console output
2. Verify your database connection
3. Ensure Prisma client is generated (`npx prisma generate`)
4. Check that your schema is up to date (`npx prisma migrate dev`)
