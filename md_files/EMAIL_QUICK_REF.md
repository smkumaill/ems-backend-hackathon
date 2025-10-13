# 🚀 Email System - Quick Reference

## ⚡ 3-Step Setup

### 1. Configure `.env`
```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASSWORD=your-app-password
```

### 2. Get Gmail App Password
https://myaccount.google.com/apppasswords

### 3. Start Server
```bash
npm run start:dev
```

## 📞 API Endpoints

### Send Single Email
```bash
POST /email-engine/emails/send-personalized
{
  "taskId": "uuid",
  "vendorId": "uuid",
  "template": {
    "subject": "Hello {{RECIPIENT_NAME}}",
    "body": "We need your services for {{EVENT_NAME}}"
  }
}
```

### Send Bulk Emails
```bash
POST /email-engine/emails/send-bulk
{
  "taskId": "uuid",
  "vendorIds": ["uuid1", "uuid2"],
  "template": { ... }
}
```

## 🎨 Template Placeholders

| Placeholder | Description |
|------------|-------------|
| `{{EVENT_NAME}}` | Event name |
| `{{EVENT_DATE}}` | Event date |
| `{{CITY}}` | Event city |
| `{{RECIPIENT_NAME}}` | Vendor name |
| `{{BUDGET}}` | Task budget |

## 📊 Email Status

- **draft** - Created but not sent
- **sent** - Successfully delivered
- **failed** - Sending failed

## 🔍 Check Logs

Look for:
```
✅ Email service initialized successfully
✅ SMTP connection verified successfully
📧 Attempting to send email...
✅ Email sent successfully to vendor@example.com
```

## 🚨 Troubleshooting

| Issue | Solution |
|-------|----------|
| "SMTP not configured" | Add SMTP vars to `.env` |
| "Invalid login" | Use App Password |
| Emails not sending | Check firewall/port 587 |

## 📚 Documentation

- `EMAIL_SETUP_COMPLETE.md` - Full guide
- `EMAIL_SYSTEM_SUMMARY.md` - Overview
- `.env.email.example` - Config examples

## ✅ Status

**FULLY IMPLEMENTED** and ready to use!
