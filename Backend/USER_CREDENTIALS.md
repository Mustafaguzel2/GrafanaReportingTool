# User Credentials

This file contains the default user credentials for the Grafana Schedule Tool.

## Creating Admin User

### Using the Admin Creation Script
Run the following command to create the default admin user:

```bash
# Navigate to the Backend directory
cd Backend

# Create admin user with default credentials
npm run create-admin

# Or run the script directly
node src/scripts/create-admin.js

# Or create custom admin user
node src/scripts/create-admin.js [username] [email] [password]
```

## Default Admin User
- **Email:** admin@grafanaschedule.com
- **Username:** admin
- **Password:** Admin123!
- **Role:** ADMIN

## Creator User
- **Email:** creator@grafanaschedule.com
- **Username:** creator
- **Password:** Creator123!
- **Role:** CREATOR

## Role Permissions

### ADMIN Role
- Can create, update, and delete users
- Can view all jobs from all users
- Can manage system settings
- Full access to admin panel

### CREATOR Role
- Can create and manage their own jobs
- Can view only their own jobs
- Cannot access user management features
- Limited access to admin panel

## Security Notes
- These are default credentials and should be changed after first login
- Passwords are hashed using bcryptjs with salt rounds of 10
- Users are stored in the MySQL database using Prisma ORM
- JWT tokens are used for authentication with configurable expiration

## Login Instructions
1. Navigate to the login page
2. Enter the email and password for the desired user
3. Click login to access the system
4. For admin users, additional admin panel features will be available
