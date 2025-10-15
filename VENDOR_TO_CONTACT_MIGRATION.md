# Vendor → Contact Migration Guide

## 🎯 Overview
The `vendors` table has been renamed to `contacts` with an added `contactType` field to support different types of contacts beyond just vendors.

## 📊 Database Changes

### Schema Changes
- **Table renamed**: `vendors` → `contacts`
- **New field**: `contactType` (string, default: 'vendor')
  - Options: `vendor`, `client`, `supplier`, `partner`, `other`
- **Removed field**: `type` (was vendor/personal)
- **Relation table renamed**: `task_vendors` → `task_contacts`
- **Field renames in relations**:
  - `vendorId` → `contactId`
  - `taskVendors` → `taskContacts`

### Migration Status
✅ Migration completed: `20251015144802_rename_vendors_to_contacts`
✅ Database schema updated
✅ Prisma Client regenerated

## 🔧 Code Updates Needed

### 1. Rename Vendors Module → Contacts Module
**Files to update:**
- `src/vendors/` → `src/contacts/`
  - `vendors.module.ts` → `contacts.module.ts`
  - `vendors.controller.ts` → `contacts.controller.ts`
  - `vendors.service.ts` → `contacts.service.ts`

### 2. Update References in Other Files

#### Gmail Service (`src/gmail/gmail.service.ts`)
- Line 32: Update comment `vendor, attendee` → `contact, attendee`
- Line 35: `vendorId` → `contactId`
- Line 303: `recipientType || 'vendor'` → `recipientType || 'contact'`
- Line 307: `vendorId` → `contactId`

#### Gmail Controller (`src/gmail/gmail.controller.ts`)
- Line 160: `@Body('vendorId')` → `@Body('contactId')`
- Line 184: `vendorId` → `contactId`
- Line 223: Update comment example

#### Gmail Webhook Service (`src/gmail/gmail-webhook.service.ts`)
- Line 280-287: Update vendor→contact references
- Line 333: `vendorId` → `contactId`
- Line 457: `vendorId` → `contactId`
- Line 504: Update log message
- Lines 518-525: Rename `handleVendorEmail` → `handleContactEmail`

#### Events Service (`src/events/events.service.ts`)
- Line 53: `taskVendors` → `taskContacts`
- Line 55: `vendor` → `contact`

#### Email Engine Controller (`src/email-engine/email-engine.controller.ts`)
- Multiple references to update vendor→contact terminology

#### Emails Controller (`src/emails/emails.controller.ts`)
- Update references if any

### 3. Update App Module
**File**: `src/app.module.ts`
- Change import: `VendorsModule` → `ContactsModule`

## 📝 Contact Types

The new `contactType` field supports:
- **`vendor`** - Service providers, suppliers (default for existing data)
- **`client`** - Customers, clients
- **`supplier`** - Material/product suppliers
- **`partner`** - Business partners, collaborators
- **`other`** - Any other type of contact

## 🔄 Migration Steps

### Step 1: Database ✅ (Completed)
- [x] Update Prisma schema
- [x] Run migration
- [x] Verify database changes

### Step 2: Backend Code (To Do)
- [ ] Rename `src/vendors/` directory to `src/contacts/`
- [ ] Update class names and references
- [ ] Update imports in all files
- [ ] Update API documentation/Swagger tags
- [ ] Update comments and log messages

### Step 3: Testing (To Do)
- [ ] Test contact CRUD operations
- [ ] Test email sending to contacts
- [ ] Test webhook handling
- [ ] Test task-contact relations
- [ ] Verify existing vendor data works as contacts

### Step 4: Documentation (To Do)
- [ ] Update API documentation
- [ ] Update README
- [ ] Update any user-facing documentation

## 🧪 Testing Checklist

```bash
# Test contact operations
curl http://localhost:3001/contacts

# Test creating contact with type
curl -X POST http://localhost:3001/contacts \
  -H "Content-Type: application/json" \
  -d '{"name":"Test Contact","category":"catering","contactType":"vendor"}'

# Test email with contact
curl -X POST http://localhost:3001/gmail/send \
  -H "Content-Type: application/json" \
  -d '{"userId":"...","to":"...","contactId":"...","recipientType":"contact"}'
```

## 💡 Benefits

1. **Flexibility**: Support for multiple contact types
2. **Better Organization**: Clearer terminology
3. **Scalability**: Easy to add new contact types
4. **Consistency**: Aligns with broader CRM terminology

## ⚠️ Breaking Changes

### API Endpoints
- `/vendors/*` → `/contacts/*`

### Request/Response Fields
- `vendorId` → `contactId`
- `vendor` → `contact`
- `taskVendors` → `taskContacts`

### Database Tables
- `vendors` → `contacts`
- `task_vendors` → `task_contacts`

## 🔍 Next Steps

Would you like me to:
1. ✅ Rename the vendors module files to contacts module?
2. ✅ Update all code references from vendor to contact?
3. ✅ Update the app.module.ts imports?
4. ✅ Add validation for contactType enum?

Let me know which updates you'd like me to make!
