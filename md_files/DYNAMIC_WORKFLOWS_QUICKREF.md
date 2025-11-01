# Dynamic Workflows - Quick Summary

## ✅ What Was Implemented

A flexible system where each workflow type can have custom fields with different data requirements.

## 🎯 The Problem Solved

Before: All tasks had the same hardcoded fields
```typescript
// Same fields for ALL tasks - not flexible!
model Task {
  budget String?
  foodCateringPreferences String?
  decisionDate DateTime?
  // What about seating capacity? Parking? Guest count?
}
```

After: Each workflow defines its own fields
```typescript
// Venue Scouting needs:
- Seating Capacity
- Catering Options
- Parking Spaces
- Has Stage?

// Invitations need:
- Guest Count
- RSVP Deadline
- Meal Preferences
- Dress Code

// Each workflow is unique!
```

## 📊 Database Structure

```
Workflow
└── customFields (WorkflowField[])
    ├── fieldName: "seatingCapacity"
    ├── fieldLabel: "Seating Capacity"
    ├── fieldType: "number"
    ├── isRequired: true
    ├── validation: { min: 10, max: 1000 }
    └── order: 1

Task
└── fieldValues (TaskFieldValue[])
    ├── fieldName: "seatingCapacity"
    └── value: "200"
```

## 🚀 Quick Start

### 1. Seed Sample Data
```bash
npx tsx seed-dynamic-workflows.ts
```

Creates 3 workflows with 32 fields total:
- Venue Scouting (10 fields)
- Guest Invitations (10 fields)
- Catering Services (12 fields)

### 2. Create a Task with Dynamic Fields

```bash
# Create task
POST /tasks
{
  "name": "Scout Wedding Venue",
  "workflowId": "venue-workflow-id",
  "eventId": "event-id"
}

# Set field values
POST /workflow-fields/tasks/{taskId}/field-values/bulk
{
  "fieldValues": {
    "seatingCapacity": "300",
    "cateringOptions": "[\"buffet\",\"plated\"]",
    "parkingSpaces": "100",
    "hasStage": "true",
    "pricePerPerson": "85.00"
  }
}

# Get task with formatted fields
GET /workflow-fields/tasks/{taskId}/with-fields
```

### 3. Create Your Own Workflow Fields

```bash
# Create a field for a workflow
POST /workflow-fields/workflows/{workflowId}/fields
{
  "fieldName": "seatingCapacity",
  "fieldLabel": "Seating Capacity",
  "fieldType": "number",
  "isRequired": true,
  "validation": { "min": 10, "max": 1000 },
  "helpText": "Maximum number of guests",
  "order": 1
}
```

## 🎨 Field Types

| Type | Example | Use Case |
|------|---------|----------|
| `text` | "Grand Hall" | Single-line input |
| `textarea` | "Beautiful venue..." | Multi-line input |
| `number` | 300 | Numeric values |
| `boolean` | true | Yes/No checkboxes |
| `select` | "indoor" | Single choice |
| `multiselect` | ["buffet","plated"] | Multiple choices |
| `date` | "2025-06-15" | Date picker |
| `datetime` | "2025-06-15T14:00:00Z" | Date + time |
| `email` | "user@example.com" | Email (validated) |
| `phone` | "+1234567890" | Phone number |
| `url` | "https://venue.com" | URL (validated) |

## 📝 API Endpoints

### Workflow Fields
- `POST /workflow-fields/workflows/:id/fields` - Create field
- `GET /workflow-fields/workflows/:id/fields` - List fields
- `PUT /workflow-fields/fields/:id` - Update field
- `DELETE /workflow-fields/fields/:id` - Delete field

### Task Field Values
- `POST /workflow-fields/tasks/:id/field-values` - Set single value
- `POST /workflow-fields/tasks/:id/field-values/bulk` - Set multiple values
- `GET /workflow-fields/tasks/:id/field-values` - Get values
- `GET /workflow-fields/tasks/:id/with-fields` - Get task with formatted fields
- `DELETE /workflow-fields/tasks/:id/field-values/:fieldName` - Delete value

## ✨ Key Features

✅ **Flexible** - Each workflow has unique fields
✅ **Type-Safe** - 11 field types with validation
✅ **Dynamic UI** - Generate forms automatically from field definitions
✅ **Validated** - Built-in validation rules (required, min/max, format)
✅ **User-Friendly** - Labels, help text, display order
✅ **Scalable** - Easy to add new workflows and fields

## 💡 Example Use Cases

### Venue Scouting
```typescript
{
  seatingCapacity: 300,
  cateringOptions: ['buffet', 'plated'],
  parkingSpaces: 100,
  hasStage: true,
  pricePerPerson: 85.00,
  availableDate: '2025-06-15'
}
```

### Guest Invitations
```typescript
{
  guestCount: 150,
  rsvpDeadline: '2025-05-01',
  invitationType: 'both',
  allowPlusOnes: true,
  mealPreferences: ['vegetarian', 'non-vegetarian'],
  dresscode: 'cocktail'
}
```

### Catering Services
```typescript
{
  serviceStyle: 'buffet',
  cuisineType: ['italian', 'mediterranean'],
  guestCount: 150,
  dietaryRestrictions: ['vegetarian', 'gluten-free'],
  budgetPerPerson: 75.00,
  includeBeverages: true
}
```

## 🔧 Frontend Integration

### Auto-Generate Forms
```typescript
// Get workflow fields
const fields = await fetch(`/workflow-fields/workflows/${workflowId}/fields`);

// Generate form inputs based on field types
fields.map(field => {
  switch(field.fieldType) {
    case 'text': return <TextField {...field} />;
    case 'number': return <NumberInput {...field} />;
    case 'select': return <Select options={field.options} />;
    case 'boolean': return <Checkbox {...field} />;
    // ...etc
  }
});
```

## 📚 Documentation

- **Complete Guide**: `md_files/DYNAMIC_WORKFLOWS_GUIDE.md`
- **API Reference**: See controller for full endpoint documentation
- **Sample Data**: Run `seed-dynamic-workflows.ts`

## 🎯 Next Steps

1. ✅ Database schema created
2. ✅ API endpoints implemented
3. ✅ Validation added
4. ✅ Sample data seeded
5. 🔜 Frontend integration
6. 🔜 Field dependencies (conditional fields)
7. 🔜 Field templates/presets

---

**Status**: ✅ Production Ready
**Committed**: Yes (main branch)
**Database**: Migrated and seeded
**API**: All endpoints working
