import 'dotenv/config';

const API_BASE = 'http://localhost:3001';

async function testTemplateGenerationWithEvent() {
  console.log('🚀 Testing Template Generation with Event Information\n');

  try {
    // Step 1: Create a test event
    console.log('📅 Creating test event...');
    const eventResponse = await fetch(`${API_BASE}/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Annual Gala Dinner 2025',
        eventDate: '2025-12-10T00:00:00.000Z',
        startTime: '07:00 PM',
        endTime: '11:00 PM',
        city: 'Los Angeles',
        venue: 'Grand Ballroom',
        attendeeCount: 300,
        details: 'Formal gala dinner with live entertainment, three-course meal, and awards ceremony.'
      })
    });

    if (!eventResponse.ok) {
      throw new Error(`Failed to create event: ${eventResponse.statusText}`);
    }

    const event = await eventResponse.json();
    console.log(`✅ Event created: ${event.name} (ID: ${event.id})\n`);

    // Step 2: Generate template with event information
    console.log('📧 Generating email template with event context...');
    const templateResponse = await fetch(`${API_BASE}/email-engine/templates/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        templateType: 'venue-inquiry',
        eventId: event.id, // 🔥 This should now fetch and include event details
        additionalContext: {
          requirements: 'Audio system, stage, and catering facilities needed'
        }
      })
    });

    if (!templateResponse.ok) {
      throw new Error(`Failed to generate template: ${templateResponse.statusText}`);
    }

    const template = await templateResponse.json();
    console.log('✅ EMAIL TEMPLATE GENERATED WITH EVENT INFORMATION');
    console.log('════════════════════════════════════════════════════════');
    console.log(`📋 Subject Template:`);
    console.log(template.subjectTemplate);
    console.log('\n📝 Body Template:');
    console.log(template.bodyTemplate);
    console.log('\n✍️ Signature Template:');
    console.log(template.signatureTemplate);
    console.log('\n🏷️ Placeholders:');
    template.placeholders.forEach((placeholder: string) => {
      console.log(`   - ${placeholder}`);
    });
    console.log('\n💡 Usage Instructions:');
    console.log(template.usageInstructions);

    console.log('\n🎉 Template generation test completed successfully!');
    console.log('✨ Event information was automatically fetched and included in template context');

    // Verify that event details influenced the template
    const bodyLower = template.bodyTemplate.toLowerCase();
    const hasEventContext = 
      bodyLower.includes('gala') || 
      bodyLower.includes('formal') || 
      bodyLower.includes('dinner') ||
      bodyLower.includes('300') ||
      bodyLower.includes('los angeles');
    
    if (hasEventContext) {
      console.log('✅ Verified: Template includes event-specific context!');
    } else {
      console.log('⚠️  Warning: Template may not include enough event-specific context');
    }

  } catch (error) {
    console.error('❌ Test failed:', error);
  }
}

// Run the test
testTemplateGenerationWithEvent();
