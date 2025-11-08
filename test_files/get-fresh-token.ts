#!/usr/bin/env tsx

/**
 * Get a fresh access token by logging in
 */

const API_BASE_URL = process.env.API_BASE_URL || 'http://localhost:3000';

interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  user: {
    id: string;
    email: string;
    name: string;
    role: string;
  };
}

async function login(email: string, password: string): Promise<LoginResponse> {
  const response = await fetch(`${API_BASE_URL}/auth/login`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email, password }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Login failed (${response.status}): ${error}`);
  }

  return response.json();
}

async function main() {
  try {
    // Use credentials from environment or defaults
    const email = process.env.TEST_EMAIL || 'smkumaill@gmail.com';
    const password = process.env.TEST_PASSWORD || 'your-password-here';

    console.log('🔐 Logging in...');
    console.log(`   Email: ${email}`);
    console.log(`   API: ${API_BASE_URL}`);

    const result = await login(email, password);

    console.log('\n✅ Login successful!\n');
    console.log('User:', result.user);
    console.log('\n📋 Tokens:');
    console.log('---');
    console.log(`ACCESS_TOKEN="${result.accessToken}"`);
    console.log(`REFRESH_TOKEN="${result.refreshToken}"`);
    console.log('---');
    console.log('\n💡 To use in other scripts:');
    console.log(`export ACCESS_TOKEN="${result.accessToken}"`);

  } catch (error) {
    console.error('❌ Error:', error);
    process.exit(1);
  }
}

main();
