const { EmailGenerationService } = require('./dist/src/email-engine/email-generation.service');
const { ConfigService } = require('@nestjs/config');

// Mock ConfigService
class MockConfigService {
  get(key) {
    if (key === 'GEMINI_API_KEY') {
      return (
        process.env.GEMINI_API_KEY ||
        process.env.AI_API_KEY ||
        process.env.GOOGLE_API_KEY ||
        'your-gemini-api-key-here'
      );
    }
    return null;
  }
}

async function testEmailGeneration() {
  const configService = new MockConfigService();
  const emailGenerationService = new EmailGenerationService(configService);

  // Dummy context for venue inquiry
  const venueContext = {
    eventName: 'Annual Tech Conference 2025',
    eventDate: new Date('2025-12-15'),
    startTime: '09:00 AM',
    endTime: '06:00 PM',
    city: 'San Francisco',
    attendeeCount: 150,
    budget: '$5,000 - $8,000',
    details: 'Professional tech conference with keynote speakers, networking sessions, and catered lunch',
    recipientName: 'Sarah Johnson',
    recipientCompany: 'Grand Plaza Hotel',
    recipientCategory: 'venue',
    stage: 'initial-inquiry'
  };

  try {
    console.log('Generating venue inquiry email...\n');
    const venueEmail = await emailGenerationService.generateVenueInquiryEmail(venueContext);
    
    console.log('=== VENUE INQUIRY EMAIL ===');
    console.log('Subject:', venueEmail.subject);
    console.log('Tone:', venueEmail.tone);
    console.log('\nBody:');
    console.log(venueEmail.body);
    
    if (venueEmail.suggestions) {
      console.log('\nSuggestions:');
      venueEmail.suggestions.forEach((suggestion, index) => {
        console.log(`${index + 1}. ${suggestion}`);
      });
    }
    
    console.log('\n' + '='.repeat(50) + '\n');

    // Dummy context for attendee invitation
    const attendeeContext = {
      eventName: 'Annual Tech Conference 2025',
      eventDate: new Date('2025-12-15'),
      startTime: '09:00 AM',
      endTime: '06:00 PM',
      city: 'San Francisco',
      venue: 'Grand Plaza Hotel',
      details: 'Join us for an exciting day of tech talks, networking, and innovation',
      recipientName: 'Alex Chen',
      recipientCompany: 'TechCorp Solutions',
      stage: 'initial-inquiry'
    };

    console.log('Generating attendee invitation email...\n');
    const attendeeEmail = await emailGenerationService.generateAttendeeInviteEmail(attendeeContext);
    
    console.log('=== ATTENDEE INVITATION EMAIL ===');
    console.log('Subject:', attendeeEmail.subject);
    console.log('Tone:', attendeeEmail.tone);
    console.log('\nBody:');
    console.log(attendeeEmail.body);
    
    if (attendeeEmail.suggestions) {
      console.log('\nSuggestions:');
      attendeeEmail.suggestions.forEach((suggestion, index) => {
        console.log(`${index + 1}. ${suggestion}`);
      });
    }

  } catch (error) {
    console.error('Error generating emails:', error.message);
    
    if (error.message.includes('API key')) {
      console.log('\nTo test with real Gemini generation, set your API key:');
      console.log('export GEMINI_API_KEY="your-actual-api-key"');
    }
  }
}

testEmailGeneration();
