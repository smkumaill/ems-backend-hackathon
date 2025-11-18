"""
Helper script to get a user ID from the database.
"""

import sys
from pathlib import Path

# Add the parent directory to path
sys.path.append(str(Path(__file__).parent.parent.parent))

from prisma import Prisma
import asyncio


async def list_users():
    """List all users in the database"""
    
    prisma = Prisma()
    await prisma.connect()
    
    try:
        users = await prisma.user.find_many(
            include={'organization': True}
        )
        
        if not users:
            print("No users found in the database!")
            return
        
        print("=" * 80)
        print("USERS IN DATABASE")
        print("=" * 80)
        
        for idx, user in enumerate(users, 1):
            print(f"\n{idx}. {user.name or 'No Name'}")
            print(f"   Email: {user.email}")
            print(f"   ID: {user.id}")
            print(f"   Organization: {user.organization.name if user.organization else 'N/A'}")
            print(f"   Status: {user.status}")
        
        print("\n" + "=" * 80)
        print(f"Total users: {len(users)}")
        print("=" * 80)
        
    finally:
        await prisma.disconnect()


if __name__ == "__main__":
    asyncio.run(list_users())
