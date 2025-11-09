import 'dotenv/config';

const API_BASE = (process.env.API_BASE ?? 'http://localhost:3001').replace(/\/$/, '');
const ACCESS_TOKEN = process.env.ACCESS_TOKEN;
const CONTACT_TYPE = process.env.CONTACT_TYPE ?? 'vendor';
const TASK_ID = process.env.TASK_ID;

if (!ACCESS_TOKEN) {
  console.error('Missing ACCESS_TOKEN env var.');
  process.exit(1);
}

interface VenueContact {
  id: string;
  name: string;
  category?: string | null;
  contactType?: string | null;
  address?: string | null;
  website?: string | null;
  phone?: string | null;
  email?: string | null;
  stars?: number | null;
  reviews?: number | null;
  matchScore?: number | null;
}

async function fetchVenues(): Promise<VenueContact[]> {
  const url = new URL('/contacts', API_BASE);
  if (CONTACT_TYPE) {
    url.searchParams.set('contactType', CONTACT_TYPE);
  }
  if (TASK_ID) {
    url.searchParams.set('taskId', TASK_ID);
  }

  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${ACCESS_TOKEN}`,
    },
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Failed to fetch venues (${response.status}): ${body}`);
  }

  return (await response.json()) as VenueContact[];
}

function printVenues(venues: VenueContact[]) {
  if (venues.length === 0) {
    console.log('No venues found for the current filters.');
    return;
  }

  console.log(`Found ${venues.length} venue(s):`);
  venues.forEach((venue, index) => {
    const score = venue.matchScore !== null && venue.matchScore !== undefined ? venue.matchScore.toFixed(3) : 'n/a';
    console.log(
      `${index + 1}. ${venue.name} | stars: ${venue.stars ?? 'n/a'} | matchScore: ${score} | email: ${venue.email ?? 'n/a'}`,
    );
  });
}

fetchVenues()
  .then(printVenues)
  .catch((error) => {
    console.error('Error fetching venues:', error);
    process.exitCode = 1;
  });
