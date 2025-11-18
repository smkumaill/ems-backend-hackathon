import { config } from 'dotenv';
import { EmailGenerationService } from '../src/email-engine/email-generation.service';
import { ConfigService } from '@nestjs/config';

// Load environment variables from .env file
config();

// Mock ConfigService for testing
class TestConfigService extends ConfigService {
  get(key: string): string | undefined {
    if (key === 'GEMINI_API_KEY') {
      return (
        process.env.GEMINI_API_KEY ||
        process.env.AI_API_KEY ||
        process.env.GOOGLE_API_KEY ||
        undefined
      );
    }
    return undefined;
  }
}

async function testEmailGeneration() {
  const configService = new TestConfigService();
  const emailGenerationService = new EmailGenerationService(configService);

  // Test data for venue inquiry email
  const venueContext = {
    eventName: 'Annual Tech Conference 2025',
    eventDate: new Date('2025-12-15'),
    startTime: '09:00 AM',
    endTime: '06:00 PM',
    city: 'San Francisco',
    attendeeCount: 150,
    budget: '$5,000 - $8,000',
    details: 'Professional tech conference with keynote speakers, networking sessions, and catered lunch. We need AV equipment and high-speed WiFi.',
    recipientName: 'Sarah Johnson',
    recipientCompany: 'Grand Plaza Hotel & Conference Center',
    recipientCategory: 'venue',
    stage: 'initial-inquiry'
  };

  console.log('🚀 Testing Email Generation Service with Dummy Data\n');
  console.log('Context being used:');
  console.log(JSON.stringify(venueContext, null, 2));
  console.log('\n' + '='.repeat(60) + '\n');

  try {
    console.log('📧 Generating venue inquiry email...\n');
    
    const venueEmail = await emailGenerationService.generateVenueInquiryEmail(venueContext);
    
    console.log('✅ VENUE INQUIRY EMAIL GENERATED');
    console.log('─'.repeat(40));
    console.log(`📋 Subject: ${venueEmail.subject}`);
    console.log(`🎭 Tone: ${venueEmail.tone}`);
    console.log('\n📝 Body:');
    console.log(venueEmail.body);
    console.log('\n✍️ Signature:');
    console.log(venueEmail.signature);
    
    if (venueEmail.suggestions && venueEmail.suggestions.length > 0) {
      console.log('\n💡 AI Suggestions:');
      venueEmail.suggestions.forEach((suggestion, index) => {
        console.log(`   ${index + 1}. ${suggestion}`);
      });
    }
    
    console.log('\n' + '='.repeat(60) + '\n');

    // Test data for attendee invitation
    const attendeeContext = {
      eventName: 'Annual Tech Conference 2025',
      eventDate: new Date('2025-12-15'),
      startTime: '09:00 AM',
      endTime: '06:00 PM',
      city: 'San Francisco',
      venue: 'Grand Plaza Hotel',
      details: 'Join industry leaders for cutting-edge tech discussions, hands-on workshops, and valuable networking opportunities.',
      recipientName: 'Alex Chen',
      recipientCompany: 'TechCorp Solutions',
      recipientCategory: 'attendee',
      stage: 'initial-inquiry'
    };

    console.log('📧 Generating attendee invitation email...\n');
    
    const attendeeEmail = await emailGenerationService.generateAttendeeInviteEmail(attendeeContext);
    
    console.log('✅ ATTENDEE INVITATION EMAIL GENERATED');
    console.log('─'.repeat(40));
    console.log(`📋 Subject: ${attendeeEmail.subject}`);
    console.log(`🎭 Tone: ${attendeeEmail.tone}`);
    console.log('\n📝 Body:');
    console.log(attendeeEmail.body);
    console.log('\n✍️ Signature:');
    console.log(attendeeEmail.signature);
    
    if (attendeeEmail.suggestions && attendeeEmail.suggestions.length > 0) {
      console.log('\n💡 AI Suggestions:');
      attendeeEmail.suggestions.forEach((suggestion, index) => {
        console.log(`   ${index + 1}. ${suggestion}`);
      });
    }

    console.log('\n🎉 Email generation test completed successfully!');

  } catch (error) {
    console.error('❌ Error generating emails:', error.message);
    
    if (error.message.includes('API key')) {
      console.log('\n💡 Note: To test with real Gemini generation, set your API key:');
      console.log('   export GEMINI_API_KEY="your-actual-gemini-api-key"');
      console.log('   Then run: npm run test:email-generation');
    }
    
    console.log('\n🔍 Debug info:');
    console.log('- Check if Gemini API key is configured');
    console.log('- Verify network connectivity');  
    console.log('- Ensure Gemini service is accessible');
  }
}

// Run the test
testEmailGeneration().catch(console.error);
