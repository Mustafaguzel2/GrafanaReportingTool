# API Documentation

## Authentication

All endpoints require authentication via JWT token stored in cookies.

### Login
**POST** `/api/users/login`

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "password123"
}
```

**Response:**
```json
{
  "message": "Login successful"
}
```

### Logout
**POST** `/api/users/logout`

**Response:**
```json
{
  "message": "Logout successful"
}
```

### Check Authentication
**GET** `/api/users/check-auth`

**Response:**
```json
{
  "success": true,
  "message": "User is authenticated",
  "user": {
    "id": "user-uuid",
    "username": "username",
    "email": "user@example.com",
    "role": "ADMIN"
  }
}
```

## User Management (Admin Only)

### Get All Users
**GET** `/api/users/get-users`

**Response:**
```json
{
  "message": "Users fetched successfully",
  "users": [
    {
      "id": "user-uuid",
      "username": "username",
      "email": "user@example.com",
      "role": "ADMIN"
    }
  ]
}
```

### Create User
**POST** `/api/users/create-user`

**Request Body:**
```json
{
  "username": "newuser",
  "email": "newuser@example.com",
  "password": "password123",
  "role": "CREATOR"
}
```

### Update User
**PUT** `/api/users/update-user`

**Request Body:**
```json
{
  "userIdToUpdate": "user-uuid",
  "username": "updateduser",
  "email": "updated@example.com",
  "role": "ADMIN"
}
```

### Delete User
**DELETE** `/api/users/delete-user/:userId`

### Change Password
**POST** `/api/users/change-password`

**Request Body:**
```json
{
  "oldPassword": "oldpassword",
  "newPassword": "newpassword"
}
```

## Job Management

### User-Specific Job Endpoints

#### Get My Jobs
**GET** `/api/users/my-jobs`

Get jobs created by the current user.

**Query Parameters:**
- `page` (number, default: 1) - Page number
- `limit` (number, default: 10) - Items per page
- `search` (string) - Search in dashboardId and companyName
- `status` (string) - Filter by job status
- `deliveryMethod` (string) - Filter by delivery method
- `companyName` (string) - Filter by company name
- `isActive` (boolean) - Filter by active status
- `sortBy` (string, default: createdAt) - Sort field
- `sortOrder` (string, default: desc) - Sort order (asc, desc)

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "job-uuid",
      "dashboardId": "dashboard-123",
      "companyName": "Company Name",
      "dateRange": "last_7_days",
      "cron": "0 9 * * 1",
      "deliveryMethod": "EMAIL",
      "status": "PENDING",
      "isActive": true,
      "createdAt": "2024-01-15T10:30:00.000Z",
      "user": {
        "id": "user-uuid",
        "username": "username",
        "email": "user@example.com",
        "role": "CREATOR"
      },
      "emailConfig": {...},
      "sftpConfig": null,
      "_count": {
        "jobRuns": 5
      }
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 25,
    "totalPages": 3,
    "hasNext": true,
    "hasPrev": false
  }
}
```

#### Get My Job
**GET** `/api/users/my-jobs/:id`

Get a specific job created by the current user.

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "job-uuid",
    "dashboardId": "dashboard-123",
    "companyName": "Company Name",
    "dateRange": "last_7_days",
    "cron": "0 9 * * 1",
    "deliveryMethod": "EMAIL",
    "status": "PENDING",
    "isActive": true,
    "createdAt": "2024-01-15T10:30:00.000Z",
    "user": {
      "id": "user-uuid",
      "username": "username",
      "email": "user@example.com",
      "role": "CREATOR"
    },
    "emailConfig": {...},
    "sftpConfig": null,
    "jobRuns": [...]
  }
}
```

### Admin Job Endpoints

#### Get All Jobs (Admin Only)
**GET** `/jobs/search/:searchTerm`

Get all jobs (admin can see all jobs, users can only see their own).

**Query Parameters:**
- `page` (number, default: 1) - Page number
- `limit` (number, default: 5) - Items per page
- `status` (string) - Filter by job status
- `deliveryMethod` (string) - Filter by delivery method
- `companyName` (string) - Filter by company name
- `isActive` (boolean) - Filter by active status
- `sortBy` (string, default: createdAt) - Sort field
- `sortOrder` (string, default: desc) - Sort order (asc, desc)

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "job-uuid",
      "dashboardId": "dashboard-123",
      "companyName": "Company Name",
      "dateRange": "last_7_days",
      "cron": "0 9 * * 1",
      "deliveryMethod": "EMAIL",
      "status": "PENDING",
      "isActive": true,
      "createdAt": "2024-01-15T10:30:00.000Z",
      "user": {
        "id": "user-uuid",
        "username": "username",
        "email": "user@example.com",
        "role": "CREATOR"
      },
      "emailConfig": {...},
      "sftpConfig": null,
      "_count": {
        "jobRuns": 5
      }
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 5,
    "total": 25,
    "totalPages": 5,
    "hasNext": true,
    "hasPrev": false
  }
}
```

#### Get Job by ID
**GET** `/jobs/:id`

Retrieve a specific job by its ID (admin can access any job, users can only access their own).

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "job-uuid",
    "dashboardId": "dashboard-123",
    "companyName": "Company Name",
    "dateRange": "last_7_days",
    "cron": "0 9 * * 1",
    "deliveryMethod": "EMAIL",
    "status": "PENDING",
    "isActive": true,
    "createdAt": "2024-01-15T10:30:00.000Z",
    "user": {
      "id": "user-uuid",
      "username": "username",
      "email": "user@example.com",
      "role": "CREATOR"
    },
    "emailConfig": {...},
    "sftpConfig": null,
    "jobRuns": [...]
  }
}
```

### Create Job
**POST** `/jobs`

Create a new job (automatically associated with the current user).

**Request Body:**
```json
{
  "dashboardId": "dashboard-123",
  "companyName": "Company Name",
  "dateRange": "last_7_days",
  "cron": "0 9 * * 1",
  "deliveryMethod": "EMAIL",
  "emailConfig": {
    "recipient": "user@example.com",
    "subject": "Weekly Report",
    "body": "Please find attached the weekly report."
  }
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "job-uuid",
    "dashboardId": "dashboard-123",
    "companyName": "Company Name",
    "dateRange": "last_7_days",
    "cron": "0 9 * * 1",
    "deliveryMethod": "EMAIL",
    "status": "PENDING",
    "isActive": true,
    "createdAt": "2024-01-15T10:30:00.000Z",
    "user": {
      "id": "user-uuid",
      "username": "username",
      "email": "user@example.com",
      "role": "CREATOR"
    },
    "emailConfig": {...},
    "sftpConfig": null
  },
  "message": "Job created successfully"
}
```

### Update Job
**PUT** `/jobs/:id`

Update an existing job (admin can update any job, users can only update their own).

**Request Body:** (Same as create job, all fields optional)

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "job-uuid",
    "dashboardId": "updated-dashboard-123",
    "companyName": "Updated Company Name"
    // ... other fields
  },
  "message": "Job updated successfully"
}
```

### Delete Job
**DELETE** `/jobs/:id`

Soft delete a job (admin can delete any job, users can only delete their own).

**Response:**
```json
{
  "success": true,
  "message": "Job deleted successfully"
}
```

### Toggle Job Status
**PUT** `/jobs/:id/toggle`

Toggle the active status of a job (admin can toggle any job, users can only toggle their own).

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "job-uuid",
    "isActive": false
    // ... other fields
  },
  "message": "Job deactivated successfully"
}
```

## Permission Rules

### User Roles
- **ADMIN**: Can access and manage all jobs and users
- **CREATOR**: Can only access and manage their own jobs

### Job Access Rules
1. **Job Creation**: All authenticated users can create jobs (automatically associated with their user account)
2. **Job Viewing**: 
   - Admin users can view all jobs
   - Creator users can only view their own jobs
3. **Job Modification**:
   - Admin users can modify any job
   - Creator users can only modify their own jobs
4. **Job Deletion**:
   - Admin users can delete any job
   - Creator users can only delete their own jobs

### Company Name Requirement
All job operations still require the `companyName` parameter as specified in the original requirements.

## Error Responses

### Authentication Errors
```json
{
  "message": "Unauthorized"
}
```

### Permission Errors
```json
{
  "success": false,
  "error": "Job not found or access denied"
}
```

### Validation Errors
```json
{
  "success": false,
  "error": "Validation failed",
  "details": ["Field is required", "Invalid format"]
}
```

## Logging

All job operations are logged with user context:
- User ID is tracked for all create, update, and delete operations
- JobLog table includes `createdBy` and `updatedBy` fields
- Comprehensive audit trail for all job modifications
