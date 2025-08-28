#!/usr/bin/env node

const { PrismaClient } = require("../generated/prisma");
const bcrypt = require("bcryptjs");

const prisma = new PrismaClient();

async function createAdminUser() {
  try {
    console.log("🚀 Creating admin user...");

    // Default admin credentials
    const adminData = {
      username: "admin",
      email: "admin@grafanaschedule.com",
      password: "Admin123!",
      role: "ADMIN"
    };

    // Check if admin user already exists
    const existingAdmin = await prisma.user.findFirst({
      where: {
        OR: [
          { email: adminData.email, isDeleted: false },
          { username: adminData.username, isDeleted: false },
          { role: "ADMIN", isDeleted: false }
        ],
      },
    });

    if (existingAdmin) {
      console.log("⚠️  Admin user already exists:");
      console.log(`   Username: ${existingAdmin.username}`);
      console.log(`   Email: ${existingAdmin.email}`);
      console.log(`   Role: ${existingAdmin.role}`);
      console.log(`   Created: ${existingAdmin.createdAt}`);
      
      // Ask if user wants to create another admin
      const readline = require('readline').createInterface({
        input: process.stdin,
        output: process.stdout
      });
      
      readline.question('Do you want to create another admin user with different credentials? (y/N): ', async (answer) => {
        if (answer.toLowerCase() === 'y' || answer.toLowerCase() === 'yes') {
          readline.question('Enter username: ', async (username) => {
            readline.question('Enter email: ', async (email) => {
              readline.question('Enter password: ', async (password) => {
                try {
                  await createUser(username, email, password, "ADMIN");
                  console.log("✅ New admin user created successfully!");
                  console.log(`   Username: ${username}`);
                  console.log(`   Email: ${email}`);
                  console.log(`   Role: ADMIN`);
                } catch (error) {
                  console.error("❌ Error creating new admin user:", error.message);
                } finally {
                  readline.close();
                  await prisma.$disconnect();
                  process.exit(0);
                }
              });
            });
          });
        } else {
          readline.close();
          await prisma.$disconnect();
          process.exit(0);
        }
      });
      return;
    }

    // Create the admin user
    await createUser(adminData.username, adminData.email, adminData.password, adminData.role);
    
    console.log("✅ Admin user created successfully!");
    console.log("📋 Admin Credentials:");
    console.log(`   Username: ${adminData.username}`);
    console.log(`   Email: ${adminData.email}`);
    console.log(`   Password: ${adminData.password}`);
    console.log(`   Role: ${adminData.role}`);
    console.log("");
    console.log("🔐 Security Note:");
    console.log("   Please change the default password after first login for security purposes.");
    console.log("");
    console.log("🌐 You can now login at your application's login page using these credentials.");

  } catch (error) {
    console.error("❌ Error creating admin user:", error.message);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

async function createUser(username, email, password, role) {
  // Validate input
  if (!username || !email || !password || !role) {
    throw new Error("All fields (username, email, password, role) are required");
  }

  if (password.length < 8) {
    throw new Error("Password must be at least 8 characters long");
  }

  // Check if user already exists
  const existingUser = await prisma.user.findFirst({
    where: {
      OR: [
        { email, isDeleted: false },
        { username, isDeleted: false },
      ],
    },
  });

  if (existingUser) {
    throw new Error(`User with email '${email}' or username '${username}' already exists`);
  }

  // Hash password
  const hashedPassword = await bcrypt.hash(password, 10);

  // Create user
  const user = await prisma.user.create({
    data: {
      username,
      email,
      password: hashedPassword,
      role,
    },
  });

  return user;
}

// Allow script to accept command line arguments for custom admin creation
if (process.argv.length > 2) {
  const [, , username, email, password] = process.argv;
  
  if (!username || !email || !password) {
    console.log("Usage: node create-admin.js [username] [email] [password]");
    console.log("Or run without arguments to use default admin credentials");
    process.exit(1);
  }

  createUser(username, email, password, "ADMIN")
    .then(() => {
      console.log("✅ Custom admin user created successfully!");
      console.log(`   Username: ${username}`);
      console.log(`   Email: ${email}`);
      console.log(`   Role: ADMIN`);
      process.exit(0);
    })
    .catch((error) => {
      console.error("❌ Error creating custom admin user:", error.message);
      process.exit(1);
    })
    .finally(() => {
      prisma.$disconnect();
    });
} else {
  // Run with default admin creation
  createAdminUser();
}
