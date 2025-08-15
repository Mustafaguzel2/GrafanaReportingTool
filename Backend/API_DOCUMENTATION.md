# Grafana PDF Exporter API Documentation

## Base URL
```
http://localhost:3001
```

## Authentication
Currently, the API does not require authentication. All endpoints are publicly accessible.

## Response Format
All API responses follow this standard format:

### Success Response
```json
{
  "success": true,
  "data": {...},
  "message": "Operation completed successfully"
}
```

### Error Response
```json
{
  "success": false,
  "error": "Error description",
  "details": ["Detailed error messages"]
}
```

## Endpoints

### Health Check
**GET** `/health`

Check if the API is running.

**Response:**
```json
{
  "status": "OK",
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

---

## Job Management

### Create Job
**POST** `/jobs`

Create a new PDF export job.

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
    "emailConfig": {...},
    "sftpConfig": null,
    "jobRuns": []
  },
  "message": "Job created successfully"
}
```

### Get All Jobs
**GET** `/jobs`

Retrieve all jobs with pagination and filtering.

**Query Parameters:**
- `page` (number, default: 1) - Page number
- `limit` (number, default: 10) - Items per page
- `search` (string) - Search in dashboardId and companyName
- `status` (string) - Filter by status (PENDING, RUNNING, COMPLETED, FAILED, CANCELLED)
- `deliveryMethod` (string) - Filter by delivery method (EMAIL, SFTP)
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

### Get Job by ID
**GET** `/jobs/:id`

Retrieve a specific job by its ID.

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
    "emailConfig": {...},
    "sftpConfig": null,
    "jobRuns": [...]
  }
}
```

### Update Job
**PUT** `/jobs/:id`

Update an existing job.

**Request Body:** (Same as create job, all fields optional)

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "job-uuid",
    "dashboardId": "updated-dashboard-123",
    "companyName": "Updated Company Name",
    // ... other fields
  },
  "message": "Job updated successfully"
}
```

### Delete Job
**DELETE** `/jobs/:id`

Soft delete a job (sets isDeleted to true and isActive to false).

**Response:**
```json
{
  "success": true,
  "message": "Job deleted successfully"
}
```

### Toggle Job Status
**PATCH** `/jobs/:id/toggle`

Toggle the active status of a job.

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "job-uuid",
    "isActive": false
  },
  "message": "Job deactivated successfully"
}
```

---

## Job Runs

### Create Job Run
**POST** `/jobs/:jobId/runs`

Create a new job run for a specific job.

**Request Body:**
```json
{
  "status": "RUNNING",
  "error": null,
  "filePath": "/path/to/file.pdf",
  "fileSize": 1024000
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "run-uuid",
    "jobId": "job-uuid",
    "status": "RUNNING",
    "startedAt": "2024-01-15T10:30:00.000Z",
    "completedAt": null,
    "error": null,
    "filePath": "/path/to/file.pdf",
    "fileSize": 1024000
  },
  "message": "Job run created successfully"
}
```

### Get Job Runs
**GET** `/jobs/:jobId/runs`

Get all runs for a specific job.

**Query Parameters:**
- `page` (number, default: 1) - Page number
- `limit` (number, default: 10) - Items per page

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "run-uuid",
      "jobId": "job-uuid",
      "status": "COMPLETED",
      "startedAt": "2024-01-15T10:30:00.000Z",
      "completedAt": "2024-01-15T10:35:00.000Z",
      "error": null,
      "filePath": "/path/to/file.pdf",
      "fileSize": 1024000
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 15,
    "totalPages": 2,
    "hasNext": true,
    "hasPrev": false
  }
}
```

### Update Job Run
**PUT** `/runs/:id`

Update a job run.

**Request Body:**
```json
{
  "status": "COMPLETED",
  "completedAt": "2024-01-15T10:35:00.000Z",
  "error": null
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "run-uuid",
    "status": "COMPLETED",
    "completedAt": "2024-01-15T10:35:00.000Z"
  },
  "message": "Job run updated successfully"
}
```

---

## Configuration Management

### Update Email Config
**PUT** `/jobs/:jobId/email-config`

Update or create email configuration for a job.

**Request Body:**
```json
{
  "recipient": "user@example.com",
  "subject": "Weekly Report",
  "body": "Please find attached the weekly report."
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "email-config-uuid",
    "jobId": "job-uuid",
    "recipient": "user@example.com",
    "subject": "Weekly Report",
    "body": "Please find attached the weekly report.",
    "createdAt": "2024-01-15T10:30:00.000Z",
    "updatedAt": "2024-01-15T10:30:00.000Z"
  },
  "message": "Email config updated successfully"
}
```

### Update SFTP Config
**PUT** `/jobs/:jobId/sftp-config`

Update or create SFTP configuration for a job.

**Request Body:**
```json
{
  "host": "sftp.example.com",
  "port": 22,
  "username": "sftpuser",
  "password": "password123",
  "path": "/reports/"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "sftp-config-uuid",
    "jobId": "job-uuid",
    "host": "sftp.example.com",
    "port": 22,
    "username": "sftpuser",
    "password": "password123",
    "path": "/reports/",
    "createdAt": "2024-01-15T10:30:00.000Z",
    "updatedAt": "2024-01-15T10:30:00.000Z"
  },
  "message": "SFTP config updated successfully"
}
```

---

## Statistics

### Get Dashboard Statistics
**GET** `/stats`

Get overall statistics for the dashboard.

**Response:**
```json
{
  "success": true,
  "data": {
    "totalJobs": 25,
    "activeJobs": 20,
    "completedJobs": 150,
    "failedJobs": 5,
    "pendingJobs": 3,
    "recentJobRuns": [
      {
        "id": "run-uuid",
        "status": "COMPLETED",
        "startedAt": "2024-01-15T10:30:00.000Z",
        "job": {
          "dashboardId": "dashboard-123",
          "companyName": "Company Name"
        }
      }
    ]
  }
}
```

---

## PDF Generation

### Generate PDF
**POST** `/generate-pdf`

Generate a PDF report (existing endpoint).

---

## Data Models

### Job
```typescript
interface Job {
  id: string;
  dashboardId: string;
  companyName: string;
  dateRange: string;
  cron: string;
  deliveryMethod: 'EMAIL' | 'SFTP';
  status: 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'CANCELLED';
  error?: string;
  lastRun?: Date;
  nextRun?: Date;
  isActive: boolean;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
  emailConfig?: EmailConfig;
  sftpConfig?: SftpConfig;
  jobRuns: JobRun[];
}
```

### EmailConfig
```typescript
interface EmailConfig {
  id: string;
  jobId: string;
  recipient: string;
  subject: string;
  body: string;
  createdAt: Date;
  updatedAt: Date;
}
```

### SftpConfig
```typescript
interface SftpConfig {
  id: string;
  jobId: string;
  host: string;
  port: number;
  username: string;
  password: string;
  path: string;
  createdAt: Date;
  updatedAt: Date;
}
```

### JobRun
```typescript
interface JobRun {
  id: string;
  jobId: string;
  status: 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED' | 'CANCELLED';
  startedAt: Date;
  completedAt?: Date;
  error?: string;
  filePath?: string;
  fileSize?: number;
}
```

---

## Error Codes

- `400` - Bad Request (validation errors)
- `404` - Not Found (resource not found)
- `409` - Conflict (duplicate entry)
- `500` - Internal Server Error

## Validation Rules

### Job Validation
- `dashboardId` - Required
- `companyName` - Required
- `dateRange` - Required
- `cron` - Required
- `deliveryMethod` - Required, must be 'EMAIL' or 'SFTP'

### Email Config Validation
- `recipient` - Required, must be valid email format
- `subject` - Required
- `body` - Required

### SFTP Config Validation
- `host` - Required
- `port` - Required, must be between 1-65535
- `username` - Required
- `password` - Required
- `path` - Required

## Example Usage

### Creating a Job with Email Configuration
```javascript
const response = await fetch('http://localhost:3001/jobs', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    dashboardId: 'dashboard-123',
    companyName: 'My Company',
    dateRange: 'last_7_days',
    cron: '0 9 * * 1',
    deliveryMethod: 'EMAIL',
    emailConfig: {
      recipient: 'reports@mycompany.com',
      subject: 'Weekly Dashboard Report',
      body: 'Please find attached the weekly dashboard report.'
    }
  })
});

const result = await response.json();
console.log(result.data.id); // Job ID
```

### Getting Jobs with Filtering
```javascript
const response = await fetch('http://localhost:3001/jobs?status=ACTIVE&deliveryMethod=EMAIL&page=1&limit=10');
const result = await response.json();
console.log(result.data); // Array of jobs
console.log(result.pagination); // Pagination info
```
