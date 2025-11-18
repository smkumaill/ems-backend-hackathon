"""
Import VenueWise venues into the contacts database.

This script reads the scraped venue data and populates the contacts table,
adding new fields where necessary.
"""

import pandas as pd
import json
import sys
from pathlib import Path

# Add the parent directory to path to import from src
sys.path.append(str(Path(__file__).parent.parent.parent))

# You'll need to install: pip install prisma
from prisma import Prisma
import asyncio


async def import_venues_to_contacts(csv_path: str, user_id: str):
    """
    Import venues from CSV to contacts database.
    
    Args:
        csv_path: Path to the venuewise_venues_complete.csv file
        user_id: The user ID to associate these contacts with
    """
    
    # Read the CSV
    print(f"Reading CSV from: {csv_path}")
    df = pd.read_csv(csv_path)
    print(f"Found {len(df)} venues to import")
    
    # Connect to database
    prisma = Prisma()
    await prisma.connect()
    
    try:
        # Get the user to verify it exists
        user = await prisma.user.find_unique(where={'id': user_id})
        if not user:
            print(f"❌ User with ID {user_id} not found!")
            return
        
        print(f"✓ Found user: {user.email}")
        
        # Statistics
        created_count = 0
        updated_count = 0
        error_count = 0
        
        # Process each venue
        for idx, row in df.iterrows():
            try:
                venue_name = row.get('name', '').strip()
                if not venue_name:
                    print(f"  ⚠️  Row {idx + 1}: Skipping - no venue name")
                    error_count += 1
                    continue
                
                # Check if contact already exists (by name and userId)
                existing_contact = await prisma.contact.find_first(
                    where={
                        'name': venue_name,
                        'userId': user_id
                    }
                )
                
                # Prepare contact data
                contact_data = {
                    'name': venue_name,
                    'category': row.get('property_type', 'Unknown') if pd.notna(row.get('property_type')) else 'Venue',
                    'contactType': 'vendor',
                    'address': None,  # Not in scraped data
                    'website': row.get('url', None) if pd.notna(row.get('url')) else None,
                    'phone': None,  # Not in scraped data
                    'email': None,  # Not in scraped data
                    'stars': 0.0,
                    'reviews': 0,
                }
                
                # Prepare venue profile data
                venue_profile_data = {
                    'maxCapacity': int(row['max_capacity']) if pd.notna(row.get('max_capacity')) and str(row.get('max_capacity')).isdigit() else None,
                    'cateringOptions': ['Food & Beverage'] if row.get('catering') == True else [],
                    'venueType': row.get('property_type', None) if pd.notna(row.get('property_type')) else None,
                    'parkingSpaces': None,
                    'hasStage': None,
                    'hasAvEquipment': None,
                    'pricePerPerson': None,
                    'availableDate': None,
                    'notes': None,
                    'amenities': {
                        'chain': row.get('chain', None) if pd.notna(row.get('chain')) else None,
                        'brand': row.get('brand', None) if pd.notna(row.get('brand')) else None,
                        'rate': row.get('rate', None) if pd.notna(row.get('rate')) else None,
                        'built': row.get('built', None) if pd.notna(row.get('built')) else None,
                        'renovated': row.get('renovated', None) if pd.notna(row.get('renovated')) else None,
                        'largest_venue': row.get('largest_venue', None) if pd.notna(row.get('largest_venue')) else None,
                        'guest_rooms': row.get('guest_rooms', None) if pd.notna(row.get('guest_rooms')) else None,
                        'number_of_venues': row.get('number_of_venues', None) if pd.notna(row.get('number_of_venues')) else None,
                        'images': row.get('images', '').split(', ') if pd.notna(row.get('images')) and row.get('images') else [],
                        'sub_venues_count': int(row['sub_venues_count']) if pd.notna(row.get('sub_venues_count')) else 0,
                        'sub_venues': json.loads(row['sub_venues_json']) if pd.notna(row.get('sub_venues_json')) and row.get('sub_venues_json') else []
                    }
                }
                
                # Remove None values from amenities
                venue_profile_data['amenities'] = {k: v for k, v in venue_profile_data['amenities'].items() if v is not None}
                
                if existing_contact:
                    # Update existing contact
                    await prisma.contact.update(
                        where={'id': existing_contact.id},
                        data=contact_data
                    )
                    
                    # Update or create venue profile
                    if existing_contact.venueProfile:
                        await prisma.venueprofile.update(
                            where={'contactId': existing_contact.id},
                            data=venue_profile_data
                        )
                    else:
                        await prisma.venueprofile.create(
                            data={
                                'contactId': existing_contact.id,
                                **venue_profile_data
                            }
                        )
                    
                    print(f"  ✓ Updated: {venue_name}")
                    updated_count += 1
                else:
                    # Create new contact with venue profile
                    new_contact = await prisma.contact.create(
                        data={
                            'userId': user_id,
                            **contact_data
                        }
                    )
                    
                    # Create venue profile
                    await prisma.venueprofile.create(
                        data={
                            'contactId': new_contact.id,
                            **venue_profile_data
                        }
                    )
                    
                    print(f"  ✓ Created: {venue_name}")
                    created_count += 1
                    
            except Exception as e:
                print(f"  ❌ Error processing {row.get('name', 'Unknown')}: {str(e)}")
                error_count += 1
                continue
        
        # Print summary
        print("\n" + "=" * 80)
        print("IMPORT SUMMARY")
        print("=" * 80)
        print(f"✓ Created: {created_count} contacts")
        print(f"✓ Updated: {updated_count} contacts")
        print(f"❌ Errors: {error_count}")
        print(f"Total processed: {created_count + updated_count + error_count}/{len(df)}")
        
    finally:
        await prisma.disconnect()


async def main():
    """Main entry point"""
    
    # Configuration
    CSV_PATH = "venuewise_venues_complete.csv"
    
    # You need to provide a valid user ID from your database
    # You can get this by querying your users table
    print("=" * 80)
    print("VENUEWISE VENUES IMPORT TO CONTACTS")
    print("=" * 80)
    print("\nThis script will import scraped venues into your contacts database.")
    print("\nPlease provide the following information:")
    
    user_id = input("\nEnter your user ID (UUID): ").strip()
    
    if not user_id:
        print("❌ User ID is required!")
        return
    
    csv_path = input(f"\nEnter CSV file path (default: {CSV_PATH}): ").strip() or CSV_PATH
    
    # Check if CSV exists
    if not Path(csv_path).exists():
        print(f"❌ CSV file not found: {csv_path}")
        return
    
    # Confirm
    print("\n" + "=" * 80)
    print("IMPORT CONFIGURATION")
    print("=" * 80)
    print(f"User ID: {user_id}")
    print(f"CSV Path: {csv_path}")
    print("\nProceed with import? (yes/no): ", end="")
    
    confirm = input().strip().lower()
    if confirm not in ['yes', 'y']:
        print("Import cancelled.")
        return
    
    print("\n" + "=" * 80)
    print("STARTING IMPORT")
    print("=" * 80 + "\n")
    
    await import_venues_to_contacts(csv_path, user_id)


if __name__ == "__main__":
    asyncio.run(main())
