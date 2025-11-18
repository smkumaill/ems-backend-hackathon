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

async function testTemplateGeneration() {
  const configService = new TestConfigService();
  const emailGenerationService = new EmailGenerationService(configService);

  console.log('🚀 Testing Email Template Generation Service\n');
  console.log('=' .repeat(60) + '\n');

  try {
    // Test venue inquiry template
    console.log('📧 Generating venue inquiry template...\n');
    
    const venueTemplate = await emailGenerationService.generateEmailTemplate(
      'venue-inquiry', 
      {
        budget: '$5,000 - $8,000',
        additionalContext: {
          requirements: ['AV equipment', 'WiFi', 'Catering space']
        }
      }
    );
    
    console.log('✅ VENUE INQUIRY TEMPLATE GENERATED');
    console.log('─'.repeat(40));
    console.log(`📋 Subject Template: ${venueTemplate.subjectTemplate}`);
    console.log(`🎭 Tone: ${venueTemplate.tone}`);
    console.log('\n📝 Body Template:');
    console.log(venueTemplate.bodyTemplate);
    console.log('\n✍️ Signature Template:');
    console.log(venueTemplate.signatureTemplate);
    
    console.log('\n🔤 Placeholders:');
    venueTemplate.placeholders.forEach((placeholder, index) => {
      console.log(`   ${index + 1}. ${placeholder}`);
    });
    
    console.log('\n📋 Instructions:');
    venueTemplate.instructions.forEach((instruction, index) => {
      console.log(`   ${index + 1}. ${instruction}`);
    });
    
    console.log('\n' + '='.repeat(60) + '\n');

    // Test attendee invitation template
    console.log('📧 Generating attendee invitation template...\n');
    
    const attendeeTemplate = await emailGenerationService.generateEmailTemplate(
      'attendee-invitation',
      {
        eventName: 'Annual Tech Conference 2025',
        additionalContext: {
          eventType: 'Professional Conference',
          benefits: ['Networking', 'Learning', 'Industry insights']
        }
      }
    );
    
    console.log('✅ ATTENDEE INVITATION TEMPLATE GENERATED');
    console.log('─'.repeat(40));
    console.log(`📋 Subject Template: ${attendeeTemplate.subjectTemplate}`);
    console.log(`🎭 Tone: ${attendeeTemplate.tone}`);
    console.log('\n📝 Body Template:');
    console.log(attendeeTemplate.bodyTemplate);
    console.log('\n✍️ Signature Template:');
    console.log(attendeeTemplate.signatureTemplate);
    
    console.log('\n🔤 Placeholders:');
    attendeeTemplate.placeholders.forEach((placeholder, index) => {
      console.log(`   ${index + 1}. ${placeholder}`);
    });
    
    console.log('\n📋 Instructions:');
    attendeeTemplate.instructions.forEach((instruction, index) => {
      console.log(`   ${index + 1}. ${instruction}`);
    });

    console.log('\n' + '='.repeat(60) + '\n');

    // Test follow-up template
    console.log('📧 Generating follow-up template...\n');
    
    const followUpTemplate = await emailGenerationService.generateEmailTemplate('follow-up');
    
    console.log('✅ FOLLOW-UP TEMPLATE GENERATED');
    console.log('─'.repeat(40));
    console.log(`📋 Subject Template: ${followUpTemplate.subjectTemplate}`);
    console.log(`🎭 Tone: ${followUpTemplate.tone}`);
    console.log('\n📝 Body Template:');
    console.log(followUpTemplate.bodyTemplate);
    console.log('\n✍️ Signature Template:');
    console.log(followUpTemplate.signatureTemplate);
    
    console.log('\n🔤 Placeholders:');
    followUpTemplate.placeholders.forEach((placeholder, index) => {
      console.log(`   ${index + 1}. ${placeholder}`);
    });
    
    console.log('\n📋 Instructions:');
    followUpTemplate.instructions.forEach((instruction, index) => {
      console.log(`   ${index + 1}. ${instruction}`);
    });

    console.log('\n🎉 Template generation test completed successfully!');

  } catch (error) {
    console.error('❌ Error generating templates:', error.message);
    
    if (error.message.includes('API key')) {
      console.log('\n💡 Note: Make sure your Gemini API key is set in the .env file');
    }
    
    console.log('\n🔍 Debug info:');
    console.log('- Check if Gemini API key is configured');
    console.log('- Verify network connectivity');  
    console.log('- Ensure Gemini service is accessible');
  }
}

// Run the test
testTemplateGeneration().catch(console.error);
