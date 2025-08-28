# Admin User Setup Guide

This guide explains how to create and manage admin users for the Grafana Schedule Tool.

## Quick Start

### 1. Create Default Admin User

```bash
# Navigate to the Backend directory
cd Backend

# Create admin user with default credentials
npm run create-admin
```

This will create an admin user with:
- **Username:** admin
- **Email:** admin@grafanaschedule.com  
- **Password:** Admin123!
- **Role:** ADMIN

### 2. Create Custom Admin User

```bash
# Create admin with custom credentials
node src/scripts/create-admin.js [username] [email] [password]

# Example:
node src/scripts/create-admin.js myadmin admin@company.com MySecurePassword123!
```

## Admin User Capabilities

Admin users have full access to the system including:

### User Management
- ✅ Create new users (both admin and creator roles)
- ✅ View all users in the system
- ✅ Update user information (username, email, role)
- ✅ Delete/deactivate users
- ✅ Access admin panel interface

### Job Management  
- ✅ View all jobs from all users
- ✅ Manage any job in the system
- ✅ Access comprehensive job logs and statistics
- ✅ Override job configurations

### System Administration
- ✅ Full API access to all endpoints
- ✅ Database management capabilities
- ✅ System-wide configuration management

## Security Best Practices

### 1. Change Default Password
**Important:** Always change the default password after first login:

1. Login with default credentials
2. Navigate to user profile/settings
3. Use "Change Password" feature
4. Choose a strong, unique password

### 2. User Management
- Create individual admin accounts for each administrator
- Avoid sharing admin credentials
- Regularly review and audit user accounts
- Remove access for inactive administrators

### 3. Password Requirements
- Minimum 8 characters
- Include uppercase and lowercase letters
- Include numbers and special characters
- Avoid common passwords or personal information

## Troubleshooting

### Admin User Already Exists
If you see "Admin user already exists", you can:

1. **Use existing admin:** Check `USER_CREDENTIALS.md` for credentials
2. **Create additional admin:** Run the script interactively and choose 'y' when prompted
3. **Reset admin password:** Use the change password feature after logging in

### Login Issues
If you cannot login with admin credentials:

1. Verify the database connection is working
2. Check that the user exists and is not deleted:
   ```bash
   npx prisma studio
   ```
3. Ensure the backend server is running
4. Check browser console for any errors

### Permission Denied
If admin features are not accessible:

1. Verify the user role is set to "ADMIN" in the database
2. Check JWT token is valid and not expired
3. Ensure admin middleware is properly configured

## API Endpoints

Admin-only endpoints (require ADMIN role):

```
POST   /api/users/create-user     - Create new user
GET    /api/users/get-users       - List all users  
PUT    /api/users/update-user     - Update user info
DELETE /api/users/delete-user/:id - Delete user
GET    /api/jobs                  - View all jobs (admin)
PUT    /api/jobs/:id              - Update any job (admin)
DELETE /api/jobs/:id              - Delete any job (admin)
```

## Database Schema

Admin users are stored in the `User` table with:

```sql
id        String   @id @default(uuid())
username  String   @unique
email     String   @unique  
password  String   -- bcrypt hashed
role      Role     -- ADMIN or CREATOR
isDeleted Boolean  @default(false)
createdAt DateTime @default(now())
updatedAt DateTime @updatedAt
```

## Support

For additional help:
1. Check the main project README
2. Review API documentation 
3. Examine application logs
4. Contact system administrator
