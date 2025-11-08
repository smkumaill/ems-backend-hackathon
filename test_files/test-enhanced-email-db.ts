import 'dotenv/config';

const API_BASE = 'http://localhost:3001';

async function testEnhancedEmailGeneration() {
  console.log('🚀 Testing Enhanced Email Generation with Database Event Fetching\n');

  try {
    // Step 1: Create a test event
    console.log('📅 Creating test event...');
    const eventResponse = await fetch(`${API_BASE}/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Tech Summit 2025',
        eventDate: '2025-11-20T00:00:00.000Z',
        startTime: '10:00 AM',
        endTime: '05:00 PM',
        city: 'New York',
        venue: 'Convention Center',
        attendeeCount: 200,
        details: 'Annual technology summit featuring AI innovations, networking sessions, and keynote speakers from leading tech companies.'
      })
    });

    if (!eventResponse.ok) {
      throw new Error(`Failed to create event: ${eventResponse.statusText}`);
    }

    const event = await eventResponse.json();
    console.log(`✅ Event created: ${event.name} (ID: ${event.id})\n`);

    // Step 2: Create a test contact (vendor)
    console.log('🏢 Creating test contact...');
    const contactResponse = await fetch(`${API_BASE}/contacts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Premium Catering Solutions',
        category: 'catering',
        email: 'info@premiumcatering.com',
        phone: '+1-555-0123',
        address: '123 Culinary Ave, New York, NY 10001',
        website: 'https://premiumcatering.com'
      })
    });

    if (!contactResponse.ok) {
      throw new Error(`Failed to create contact: ${contactResponse.statusText}`);
    }

    const contact = await contactResponse.json();
    console.log(`✅ Contact created: ${contact.name} (ID: ${contact.id})\n`);

    // Step 3: Create a workflow
    console.log('⚙️ Creating email workflow...');
    const workflowResponse = await fetch(`${API_BASE}/email-engine/workflows`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Tech Summit Vendor Outreach',
        type: 'venue-scouting',
        eventId: event.id
      })
    });

    if (!workflowResponse.ok) {
      throw new Error(`Failed to create workflow: ${workflowResponse.statusText}`);
    }

    const workflow = await workflowResponse.json();
    console.log(`✅ Workflow created: ${workflow.name} (ID: ${workflow.id})\n`);

    // Step 4: Generate email using the enhanced endpoint with eventId
    console.log('📧 Generating email with database event information...');
    const emailResponse = await fetch(`${API_BASE}/email-engine/emails/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        workflowId: workflow.id,
        recipientType: 'vendor',
        recipientId: contact.id,
        stage: 'initial-inquiry',
        eventId: event.id, // This will fetch event data from database
        context: {
          budget: '$8,000 - $12,000',
          specialRequirements: 'Vegetarian and gluten-free options required'
        }
      })
    });

    if (!emailResponse.ok) {
      throw new Error(`Failed to generate email: ${emailResponse.statusText}`);
    }

    const generatedEmail = await emailResponse.json();
    console.log('✅ EMAIL GENERATED WITH DATABASE EVENT DATA');
    console.log('────────────────────────────────────────');
    console.log(`📋 Subject: ${generatedEmail.subject}`);
    console.log(`🎯 Recipient: ${generatedEmail.recipientName} (${generatedEmail.recipientEmail})`);
    console.log(`🔗 Event ID: ${generatedEmail.eventId}`);
    console.log(`🔗 Task ID: ${generatedEmail.taskId || 'None'}`);
    console.log('\n📝 Email Body:');
    console.log(generatedEmail.body);
    
    if (generatedEmail.metadata?.tone) {
      console.log(`\n🎭 Tone: ${generatedEmail.metadata.tone}`);
    }

    if (generatedEmail.metadata?.suggestions) {
      console.log('\n💡 AI Suggestions:');
      generatedEmail.metadata.suggestions.forEach((suggestion: string, index: number) => {
        console.log(`   ${index + 1}. ${suggestion}`);
      });
    }

    console.log('\n🎉 Enhanced email generation test completed successfully!');
    console.log('✨ Event information was automatically fetched from the database and used in email context');

  } catch (error) {
    console.error('❌ Test failed:', error);
  }
}

// Run the test
testEnhancedEmailGeneration();
