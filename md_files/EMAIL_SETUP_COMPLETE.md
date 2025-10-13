# Complete Email Setup Guide

## 🎯 Overview

Your email sending system is now fully configured! The system can:
- ✅ Personalize emails with AI for each vendor
- ✅ Send emails via SMTP (Gmail, SendGrid, Office365, etc.)
- ✅ Track email status (draft, sent, failed)
- ✅ Handle bulk email sending
- ✅ Gracefully fall back when SMTP is not configured

## 📋 What Was Implemented

### 1. **Email Service** (`src/email/email.service.ts`)
- Full SMTP email sending functionality using Nodemailer
- Automatic configuration detection
- Graceful degradation when SMTP is not configured
- HTML to text conversion
- Comprehensive logging

### 2. **Email Module** (`src/email/email.module.ts`)
- Modular email service
- Integrated with ConfigModule
- Exported for use across the application

### 3. **Integration with Email Engine**
- Updated `EmailEngineService` to use `EmailService`
- Real email sending in `sendPersonalizedEmail()` method
- Automatic status updates (draft → sent/failed)
- Error handling and logging

### 4. **Email Status Tracking**
- Emails start as "draft" when created
- Status changes to "sent" when successfully delivered
- Status changes to "failed" if sending fails
- `sentAt` timestamp recorded on successful sending

## 🚀 Quick Start

### Step 1: Configure SMTP Settings

Add these environment variables to your `.env` file:

```env
# For Gmail (recommended for testing)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASSWORD=your-app-password
SMTP_SECURE=false
SMTP_FROM=your-email@gmail.com
```

### Step 2: Set Up Gmail App Password (Recommended)

1. **Enable 2-Step Verification**
   - Go to https://myaccount.google.com/security
   - Enable "2-Step Verification"

2. **Generate App Password**
   - Go to https://myaccount.google.com/apppasswords
   - Select "Mail" and your device
   - Copy the 16-character password

3. **Update `.env`**
   ```env
   SMTP_USER=yourname@gmail.com
   SMTP_PASSWORD=abcd efgh ijkl mnop  # The generated app password
   ```

### Step 3: Start the Server

```bash
npm run start:dev
```

You should see in the logs:
```
✅ Email service initialized successfully
   SMTP Host: smtp.gmail.com
   SMTP Port: 587
   SMTP User: your-email@gmail.com
✅ SMTP connection verified successfully
```

### Step 4: Test Email Sending

```bash
# Send personalized email to one vendor
curl -X POST http://localhost:3000/email-engine/emails/send-personalized \
  -H "Content-Type: application/json" \
  -d '{
    "taskId": "your-task-id",
    "vendorId": "your-vendor-id",
    "template": {
      "subject": "Venue Inquiry for {{EVENT_NAME}}",
      "body": "Dear {{RECIPIENT_NAME}},\n\nWe are organizing {{EVENT_NAME}}..."
    }
  }'
```

## 📧 SMTP Provider Setup

### Gmail Setup

**Advantages:** Easy to set up, reliable, free tier available

```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=yourname@gmail.com
SMTP_PASSWORD=your-app-password  # Get from https://myaccount.google.com/apppasswords
SMTP_SECURE=false
SMTP_FROM=yourname@gmail.com
```

**Limits:** 500 emails/day for free accounts

### SendGrid Setup

**Advantages:** Higher limits, better deliverability, email analytics

1. Sign up at https://sendgrid.com
2. Verify your sender identity
3. Create an API Key

```env
SMTP_HOST=smtp.sendgrid.net
SMTP_PORT=587
SMTP_USER=apikey
SMTP_PASSWORD=SG.your-api-key-here
SMTP_SECURE=false
SMTP_FROM=your-verified-sender@yourdomain.com
```

**Limits:** 100 emails/day free, paid plans available

### Office365/Outlook Setup

```env
SMTP_HOST=smtp.office365.com
SMTP_PORT=587
SMTP_USER=yourname@outlook.com
SMTP_PASSWORD=your-password
SMTP_SECURE=false
SMTP_FROM=yourname@outlook.com
```

### AWS SES Setup

```env
SMTP_HOST=email-smtp.us-east-1.amazonaws.com
SMTP_PORT=587
SMTP_USER=your-smtp-username
SMTP_PASSWORD=your-smtp-password
SMTP_SECURE=false
SMTP_FROM=your-verified-email@yourdomain.com
```

## 🔧 How It Works

### Email Sending Flow

```
1. Frontend calls POST /email-engine/emails/send-personalized
   ↓
2. Backend fetches task, event, and vendor data
   ↓
3. AI personalizes the email template
   ↓
4. Email saved to database with status="draft"
   ↓
5. EmailService attempts to send via SMTP
   ↓
6a. SUCCESS: Status updated to "sent", sentAt timestamp recorded
6b. FAILURE: Status updated to "failed", error logged
   ↓
7. Response sent to frontend with status and details
```

### Status Transitions

```
draft → sent    (email successfully delivered)
draft → failed  (SMTP error, invalid email, etc.)
```

### When SMTP Is Not Configured

If SMTP settings are missing, the system:
1. ✅ Still creates and saves emails as "draft"
2. ✅ Logs a warning about missing configuration
3. ✅ Returns success with a note about SMTP
4. ⚠️  Emails remain in "draft" status
5. 📝 You can still see the personalized content in the database

This allows you to:
- Test the system without email sending
- Review generated emails before sending
- Set up SMTP later without code changes

## 📊 Database Fields

The `emails` table tracks:

```typescript
{
  id: string;          // UUID
  status: string;      // "draft" | "sent" | "failed" | "replied"
  sentAt: DateTime;    // null for draft, timestamp when sent
  subject: string;     // Personalized subject
  body: string;        // Personalized body
  recipientEmail: string;  // Vendor email
  recipientName: string;   // Vendor name
  metadata: JSON;      // Original template, context, etc.
  // ... other fields
}
```

## 🔍 Logging

The system provides detailed logs:

```
=== SENDING PERSONALIZED EMAIL ===
Task ID: xxx
Vendor ID: xxx
===================================

Personalization context: {...}
AI personalization successful
Personalized email generated:
Subject: Personalized Subject Line
Body length: 523 characters

Email saved to database with ID: xxx
📧 Attempting to send email...
✅ Email sent successfully to vendor@example.com
```

## 🚨 Troubleshooting

### Issue: "SMTP not configured"

**Solution:** Add SMTP environment variables to `.env` file

```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASSWORD=your-app-password
```

### Issue: "Invalid login" (Gmail)

**Solution:** You need an App Password, not your regular password

1. Enable 2-Step Verification
2. Generate App Password at https://myaccount.google.com/apppasswords
3. Use the 16-character password in `.env`

### Issue: "Connection timeout"

**Solutions:**
- Check firewall settings (port 587 must be open)
- Try port 465 with `SMTP_SECURE=true`
- Verify SMTP_HOST is correct
- Check if your ISP blocks SMTP ports

### Issue: Emails go to spam

**Solutions:**
- Use a verified sender domain
- Set up SPF, DKIM, and DMARC records
- Use a reputable SMTP provider (SendGrid, AWS SES)
- Avoid spam trigger words in subject/body

### Issue: "Task not found" or "Vendor not found"

**Solution:** Verify the IDs exist in your database

```bash
# Check tasks
curl http://localhost:3000/tasks

# Check vendors
curl http://localhost:3000/vendors
```

## 📖 API Reference

### Send Personalized Email

```
POST /email-engine/emails/send-personalized
```

**Request:**
```json
{
  "taskId": "uuid",
  "vendorId": "uuid",
  "template": {
    "subject": "Subject with {{PLACEHOLDERS}}",
    "body": "Email body...",
    "signature": "Best regards..."
  },
  "additionalContext": {
    "urgency": "high"
  }
}
```

**Response (Success):**
```json
{
  "success": true,
  "email": {
    "id": "email-uuid",
    "status": "sent",
    "sentAt": "2024-01-15T10:30:00.000Z",
    "subject": "Personalized Subject",
    "body": "Personalized Body",
    "recipientEmail": "vendor@example.com"
  },
  "message": "Email personalized and sent successfully",
  "emailServiceResult": {
    "success": true,
    "messageId": "<message-id@server>"
  }
}
```

**Response (SMTP Not Configured):**
```json
{
  "success": true,
  "email": {
    "id": "email-uuid",
    "status": "failed",
    "subject": "Personalized Subject",
    "body": "Personalized Body"
  },
  "message": "Email personalized but sending failed",
  "error": "SMTP not configured",
  "note": "Email saved as failed. Configure SMTP settings to enable sending."
}
```

### Send Bulk Emails

```
POST /email-engine/emails/send-bulk
```

**Request:**
```json
{
  "taskId": "uuid",
  "vendorIds": ["uuid1", "uuid2", "uuid3"],
  "template": {
    "subject": "Subject...",
    "body": "Body..."
  }
}
```

**Response:**
```json
{
  "success": true,
  "total": 3,
  "succeeded": 2,
  "failed": 1,
  "results": [
    {
      "vendorId": "uuid1",
      "success": true,
      "emailId": "email-uuid-1",
      "recipientEmail": "vendor1@example.com"
    }
  ],
  "errors": [
    {
      "vendorId": "uuid3",
      "success": false,
      "error": "SMTP not configured"
    }
  ]
}
```

## 🔐 Security Best Practices

1. **Never commit `.env` files** to version control
2. **Use App Passwords** instead of regular passwords
3. **Rotate credentials** regularly
4. **Use environment-specific configs** (dev, staging, prod)
5. **Monitor email sending logs** for suspicious activity
6. **Implement rate limiting** for bulk sends

## 📈 Performance Considerations

### Bulk Email Sending

The current implementation sends emails sequentially:
- ✅ Simple and reliable
- ✅ Easy error handling
- ⚠️  Slower for large batches

For high-volume sending, consider:
1. **Batch Processing**: Process in chunks of 10-20
2. **Queue System**: Use Bull/Redis for background jobs
3. **Parallel Sending**: Send multiple emails concurrently
4. **Rate Limiting**: Respect SMTP provider limits

### Example: Parallel Processing

```typescript
// Process in batches of 10
const BATCH_SIZE = 10;
for (let i = 0; i < vendorIds.length; i += BATCH_SIZE) {
  const batch = vendorIds.slice(i, i + BATCH_SIZE);
  await Promise.all(batch.map(vendorId => 
    this.sendPersonalizedEmail({ taskId, vendorId, template })
  ));
}
```

## 🎉 Next Steps

1. **Configure SMTP** for your preferred provider
2. **Test email sending** with a single vendor
3. **Verify email delivery** (check inbox/spam)
4. **Test bulk sending** with multiple vendors
5. **Monitor logs** for any issues
6. **Set up email templates** in your frontend
7. **Implement email tracking** (opens, clicks) if needed

## 📞 Support

- Check server logs for detailed error messages
- Review `.env.email.example` for configuration examples
- Test SMTP connection with: `npm run test:email` (if implemented)
- Verify email records in database: `SELECT * FROM emails;`

---

**Status**: ✅ Fully Configured and Ready to Use

**Documentation Date**: January 2024
