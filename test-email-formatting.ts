/**
 * Test script to demonstrate the new email formatting
 */

// Example plain text email (what you showed me)
const plainTextEmail = `Dear {{RECIPIENT_NAME}}, I hope this message finds you well. I am reaching out to inquire about the availability of your venue for our upcoming event, "Event Thousand", which is scheduled to take place on January 15, 2025, from 09:00 to 22:00 in Dubai. We anticipate approximately 100 attendees for this event. Could you please provide the following information regarding your venue? 1. Availability for the specified date and time. 2. Capacity and layout options for 100 attendees. 3. Amenities and services included with the venue rental. 4. Pricing details and any additional fees that may apply. 5. Parking and transportation options for attendees. Your assistance is greatly appreciated as we plan for this important event. Thank you for your attention, and I look forward to your prompt response. Best regards, {{SENDER_NAME}} {{SENDER_TITLE}} {{SENDER_COMPANY}} Email: {{SENDER_EMAIL}} Phone: {{SENDER_PHONE}}`;

// The AI should be generating emails with proper line breaks like this:
const properlyFormattedEmail = `Dear {{RECIPIENT_NAME}},

I hope this message finds you well. I am reaching out to inquire about the availability of your venue for our upcoming event, "Event Thousand", which is scheduled to take place on January 15, 2025, from 09:00 to 22:00 in Dubai. We anticipate approximately 100 attendees for this event.

Could you please provide the following information regarding your venue?

1. Availability for the specified date and time.
2. Capacity and layout options for 100 attendees.
3. Amenities and services included with the venue rental.
4. Pricing details and any additional fees that may apply.
5. Parking and transportation options for attendees.

Your assistance is greatly appreciated as we plan for this important event. Thank you for your attention, and I look forward to your prompt response.

Best regards,
{{SENDER_NAME}}
{{SENDER_TITLE}}
{{SENDER_COMPANY}}
Email: {{SENDER_EMAIL}}
Phone: {{SENDER_PHONE}}`;

function escapeHtml(text: string): string {
  const map: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  };
  return text.replace(/[&<>"']/g, char => map[char]);
}

function convertTextToHtml(text: string): string {
  // Split into paragraphs (double line breaks)
  const paragraphs = text.split(/\n\n+/);
  
  // Convert each paragraph
  const htmlParagraphs = paragraphs.map(para => {
    // Check if it's a numbered list item
    if (/^\d+\./.test(para.trim())) {
      // Handle numbered lists
      const items = para.split(/\n(?=\d+\.)/);
      const listItems = items.map(item => {
        const content = item.replace(/^\d+\.\s*/, '').trim();
        return `<li>${escapeHtml(content)}</li>`;
      }).join('\n');
      return `<ol>${listItems}</ol>`;
    }
    
    // Check if it's a bullet list
    if (/^[-*•]/.test(para.trim())) {
      const items = para.split(/\n(?=[-*•])/);
      const listItems = items.map(item => {
        const content = item.replace(/^[-*•]\s*/, '').trim();
        return `<li>${escapeHtml(content)}</li>`;
      }).join('\n');
      return `<ul>${listItems}</ul>`;
    }
    
    // Regular paragraph - convert single line breaks to <br>
    const lines = para.split('\n').map(line => escapeHtml(line.trim())).filter(line => line);
    if (lines.length === 0) return '';
    if (lines.length === 1) return `<p>${lines[0]}</p>`;
    return `<p>${lines.join('<br>')}</p>`;
  });
  
  // Wrap in basic HTML structure for better email rendering
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    body {
      font-family: Arial, sans-serif;
      line-height: 1.6;
      color: #333;
      max-width: 600px;
      margin: 0 auto;
      padding: 20px;
    }
    p {
      margin: 0 0 16px 0;
    }
    ol, ul {
      margin: 0 0 16px 0;
      padding-left: 24px;
    }
    li {
      margin-bottom: 8px;
    }
  </style>
</head>
<body>
${htmlParagraphs.join('\n')}
</body>
</html>`.trim();
}

console.log('=== PLAIN TEXT EMAIL (PROBLEM) ===');
console.log(plainTextEmail);
console.log('\n\n');

console.log('=== PROPERLY FORMATTED TEXT (WHAT AI SHOULD GENERATE) ===');
console.log(properlyFormattedEmail);
console.log('\n\n');

console.log('=== HTML OUTPUT (WHAT GETS SENT) ===');
console.log(convertTextToHtml(properlyFormattedEmail));
