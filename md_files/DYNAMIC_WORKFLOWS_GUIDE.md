# Dynamic Workflow Fields - Implementation Guide

## Overview

This system allows each workflow type to have custom fields that store different information. For example:
- **Venue Scouting** needs: seating capacity, catering options, parking spaces
- **Guest Invitations** needs: guest count, RSVP deadline, meal preferences
- **Catering** needs: service style, cuisine type, dietary restrictions

## Architecture

### Database Schema

```
Workflow
├── customFields (WorkflowField[])
└── tasks (Task[])
    └── fieldValues (TaskFieldValue[])

WorkflowField (defines what fields a workflow has)
├── fieldName: string (e.g., "seatingCapacity")
├── fieldLabel: string (e.g., "Seating Capacity")
├── fieldType: enum (text, number, boolean, select, multiselect, date, etc.)
├── isRequired: boolean
├── options: JSON (for select/multiselect)
├── validation: JSON (min, max, pattern, etc.)
├── helpText: string
└── order: number

TaskFieldValue (stores actual values for tasks)
├── taskId: string
├── fieldName: string
└── value: string (stored as string, parsed based on fieldType)
```

### Field Types

- `text`: Single-line text input
- `textarea`: Multi-line text input
- `number`: Numeric input (with min/max validation)
- `boolean`: True/false checkbox
- `select`: Single selection dropdown
- `multiselect`: Multiple selection dropdown
- `date`: Date picker
- `datetime`: Date and time picker
- `email`: Email input (with validation)
- `phone`: Phone number input
- `url`: URL input (with validation)

## API Endpoints

### Workflow Fields Management

#### 1. Create a workflow field
```http
POST /workflow-fields/workflows/{workflowId}/fields
Authorization: Bearer <jwt>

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

#### 2. Get all fields for a workflow
```http
GET /workflow-fields/workflows/{workflowId}/fields
Authorization: Bearer <jwt>

Response:
[
  {
    "id": "uuid",
    "fieldName": "seatingCapacity",
    "fieldLabel": "Seating Capacity",
    "fieldType": "number",
    "isRequired": true,
    "validation": { "min": 10, "max": 1000 },
    "helpText": "Maximum number of guests",
    "order": 1
  },
  ...
]
```

#### 3. Update a field
```http
PUT /workflow-fields/fields/{fieldId}
Authorization: Bearer <jwt>

{
  "fieldLabel": "Maximum Seating",
  "validation": { "min": 20, "max": 2000 }
}
```

#### 4. Delete a field
```http
DELETE /workflow-fields/fields/{fieldId}
Authorization: Bearer <jwt>
```

### Task Field Values

#### 1. Set a field value for a task
```http
POST /workflow-fields/tasks/{taskId}/field-values
Authorization: Bearer <jwt>

{
  "fieldName": "seatingCapacity",
  "value": "200"
}
```

#### 2. Set multiple field values at once
```http
POST /workflow-fields/tasks/{taskId}/field-values/bulk
Authorization: Bearer <jwt>

{
  "fieldValues": {
    "seatingCapacity": "200",
    "cateringOptions": "[\"buffet\",\"plated\"]",
    "hasStage": "true",
    "pricePerPerson": "75.50"
  }
}
```

#### 3. Get field values for a task
```http
GET /workflow-fields/tasks/{taskId}/field-values
Authorization: Bearer <jwt>

Response:
[
  {
    "id": "uuid",
    "taskId": "task-uuid",
    "fieldName": "seatingCapacity",
    "value": "200"
  },
  ...
]
```

#### 4. Get task with formatted field values
```http
GET /workflow-fields/tasks/{taskId}/with-fields
Authorization: Bearer <jwt>

Response:
{
  "id": "task-uuid",
  "name": "Scout Wedding Venue",
  "workflowId": "workflow-uuid",
  ...
  "formattedFields": [
    {
      "id": "field-uuid",
      "fieldName": "seatingCapacity",
      "fieldLabel": "Seating Capacity",
      "fieldType": "number",
      "isRequired": true,
      "validation": { "min": 10, "max": 1000 },
      "value": "200",
      "parsedValue": 200
    },
    {
      "fieldName": "cateringOptions",
      "fieldLabel": "Catering Options",
      "fieldType": "multiselect",
      "options": ["buffet", "plated", "cocktail"],
      "value": "[\"buffet\",\"plated\"]",
      "parsedValue": ["buffet", "plated"]
    }
  ]
}
```

## Usage Examples

### Example 1: Setting Up Venue Scouting Workflow

```typescript
// 1. Create workflow (already exists from seed)
const venueWorkflow = await prisma.workflow.findUnique({
  where: { name: 'Venue Scouting' },
  include: { customFields: true }
});

// 2. Create a task
const task = await prisma.task.create({
  data: {
    name: 'Scout Wedding Venue at Grand Hall',
    eventId: eventId,
    workflowId: venueWorkflow.id,
  }
});

// 3. Set field values
await fetch(`/workflow-fields/tasks/${task.id}/field-values/bulk`, {
  method: 'POST',
  headers: { 'Authorization': `Bearer ${token}` },
  body: JSON.stringify({
    fieldValues: {
      seatingCapacity: '300',
      cateringOptions: JSON.stringify(['buffet', 'plated']),
      venueType: 'indoor',
      parkingSpaces: '100',
      hasStage: 'true',
      hasAV: 'true',
      pricePerPerson: '85.00',
      venueWebsite: 'https://grandhall.com',
      availableDate: '2025-06-15',
      notes: 'Beautiful venue with great natural lighting'
    }
  })
});

// 4. Get task with formatted values
const taskWithFields = await fetch(
  `/workflow-fields/tasks/${task.id}/with-fields`,
  { headers: { 'Authorization': `Bearer ${token}` } }
);
```

### Example 2: Setting Up Guest Invitations

```typescript
// 1. Get invitation workflow
const invitationWorkflow = await prisma.workflow.findUnique({
  where: { name: 'Guest Invitations' }
});

// 2. Create task
const task = await prisma.task.create({
  data: {
    name: 'Send Wedding Invitations',
    eventId: eventId,
    workflowId: invitationWorkflow.id,
  }
});

// 3. Set field values
await fetch(`/workflow-fields/tasks/${task.id}/field-values/bulk`, {
  method: 'POST',
  headers: { 'Authorization': `Bearer ${token}` },
  body: JSON.stringify({
    fieldValues: {
      guestCount: '150',
      invitationType: 'both',
      deliveryMethod: JSON.stringify(['email', 'mail']),
      rsvpDeadline: '2025-05-01',
      allowPlusOnes: 'true',
      mealPreferences: JSON.stringify(['vegetarian', 'non-vegetarian', 'gluten-free']),
      dresscode: 'cocktail',
      invitationDesigner: 'Elegant Invites Co',
      designerEmail: 'contact@elegantinvites.com',
      sendReminders: 'true'
    }
  })
});
```

### Example 3: Dynamic Form Generation in Frontend

```typescript
// Get workflow with fields
const workflow = await fetch(`/workflow-fields/workflows/${workflowId}/fields`);
const fields = await workflow.json();

// Generate form dynamically
function renderDynamicForm(fields) {
  return fields.map(field => {
    switch(field.fieldType) {
      case 'text':
      case 'email':
      case 'url':
        return (
          <TextField
            key={field.fieldName}
            label={field.fieldLabel}
            name={field.fieldName}
            type={field.fieldType}
            required={field.isRequired}
            helperText={field.helpText}
          />
        );
      
      case 'number':
        return (
          <TextField
            key={field.fieldName}
            label={field.fieldLabel}
            name={field.fieldName}
            type="number"
            required={field.isRequired}
            inputProps={{
              min: field.validation?.min,
              max: field.validation?.max
            }}
            helperText={field.helpText}
          />
        );
      
      case 'boolean':
        return (
          <FormControlLabel
            key={field.fieldName}
            control={<Checkbox name={field.fieldName} />}
            label={field.fieldLabel}
          />
        );
      
      case 'select':
        return (
          <Select
            key={field.fieldName}
            label={field.fieldLabel}
            name={field.fieldName}
            required={field.isRequired}
          >
            {field.options.map(option => (
              <MenuItem value={option}>{option}</MenuItem>
            ))}
          </Select>
        );
      
      case 'multiselect':
        return (
          <Select
            key={field.fieldName}
            label={field.fieldLabel}
            name={field.fieldName}
            multiple
            required={field.isRequired}
          >
            {field.options.map(option => (
              <MenuItem value={option}>{option}</MenuItem>
            ))}
          </Select>
        );
      
      case 'date':
        return (
          <DatePicker
            key={field.fieldName}
            label={field.fieldLabel}
            name={field.fieldName}
            required={field.isRequired}
          />
        );
      
      case 'textarea':
        return (
          <TextField
            key={field.fieldName}
            label={field.fieldLabel}
            name={field.fieldName}
            multiline
            rows={4}
            required={field.isRequired}
            helperText={field.helpText}
          />
        );
      
      default:
        return null;
    }
  });
}
```

## Seeding Sample Data

Run the seed script to create sample workflows with fields:

```bash
npx tsx seed-dynamic-workflows.ts
```

This creates:
- **Venue Scouting** workflow with 10 fields
- **Guest Invitations** workflow with 10 fields
- **Catering Services** workflow with 12 fields

## Validation

The system automatically validates field values based on:

1. **Required fields**: `isRequired: true`
2. **Number validation**: `validation: { min: 10, max: 1000 }`
3. **Email format**: `fieldType: 'email'`
4. **URL format**: `fieldType: 'url'`
5. **Date format**: `fieldType: 'date'`
6. **Select options**: Must match one of `options`
7. **Multiselect options**: All values must be in `options`

## Benefits

✅ **Flexible**: Each workflow can have different fields
✅ **Type-safe**: Field types ensure proper validation
✅ **Dynamic UI**: Forms can be generated automatically from field definitions
✅ **Scalable**: Easy to add new workflows and fields
✅ **Validated**: Built-in validation rules per field type
✅ **User-friendly**: Help text and labels for better UX

## Migration from Old System

If you have existing tasks with hardcoded fields like `budget`, `foodCateringPreferences`, etc., you can:

1. Create corresponding workflow fields
2. Migrate data to `TaskFieldValue` table
3. Optionally keep old fields for backward compatibility
4. Gradually deprecate old fields

## Future Enhancements

- [ ] Field dependencies (show field B only if field A = X)
- [ ] Conditional validation rules
- [ ] Field groups/sections
- [ ] Default field templates for common workflows
- [ ] Import/export workflow templates
- [ ] Field value history/audit log
