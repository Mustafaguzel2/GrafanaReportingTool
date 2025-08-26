const jwt = require("jsonwebtoken");
const config = require("../config/config");
const { PrismaClient } = require("../generated/prisma");
const bcrypt = require("bcryptjs");
const { logToDatabase } = require("../utils/logger");
const { validateUser, validateUserUpdate } = require("../utils/userValidation");

const prisma = new PrismaClient();

const createUser = async (req, res) => {
  try {
    const userId = req.userId;
    const { username, email, password, role } = req.body;
    const isValidUser = validateUser(req.body);
    if (!isValidUser) {
      return res.status(400).json({ message: "Invalid user data" });
    }

    // Check if user exists (including deleted users)
    const isUserExists = await prisma.user.findFirst({
      where: {
        OR: [
          { email, isDeleted: false },
          { username, isDeleted: false },
        ],
      },
    });

    if (isUserExists) {
      return res.status(400).json({ message: "User already exists" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: { username, email, password: hashedPassword, role },
    });

    logToDatabase(null, "INFO", "User created", userId, "CREATE", {
      username: user.username,
      email: user.email,
      role: user.role,
    });

    res.status(201).json({ message: "User created successfully" });
  } catch (error) {
    logToDatabase(null, "ERROR", "Error creating user", userId, "CREATE", {
      error: error.message,
    });
    res.status(500).json({ message: "Internal server error" });
  }
};

const login = async (req, res) => {
  try {
    const { email, password } = req.body;
    // Validate input
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required",
      });
    }
    // Find user and exclude deleted users
    const user = await prisma.user.findFirst({
      where: {
        email,
        isDeleted: false,
      },
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid credentials",
      });
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: "Invalid credentials",
      });
    }

    const token = jwt.sign({ userId: user.id }, config.jwt.secret, {
      expiresIn: config.jwt.expiresIn,
    });

    // Set cookie for httpOnly storage
    res.cookie("authToken", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      maxAge: 7 * 24 * 60 * 60 * 1000, // 1 week
      sameSite: "lax",
    });

    res.status(200).json({
      success: true,
      message: "Login successful",
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

const logout = async (req, res) => {
  try {
    // Clear the httpOnly cookie
    res.cookie("authToken", "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      maxAge: 0,
    });

    res.status(200).json({
      success: true,
      message: "Logout successful",
      clearLocalStorage: true, // Indicate frontend should clear localStorage
    });
  } catch (error) {
    console.error("Logout error:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

const getUsers = async (req, res) => {
  try {
    const userId = req.userId;
    const { page = 1, limit = 10, search = "" } = req.query;

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const take = parseInt(limit);

    // Build where clause for email search only and exclude deleted users
    let whereClause = {
      isDeleted: false,
    };
    if (search) {
      whereClause.email = { contains: search };
    }

    // Get users with pagination
    const [users, total] = await Promise.all([
      prisma.user.findMany({
        where: whereClause,
        select: {
          id: true,
          username: true,
          email: true,
          role: true,
          createdAt: true,
        },
        orderBy: {
          createdAt: "desc",
        },
        skip,
        take,
      }),
      prisma.user.count({ where: whereClause }),
    ]);

    const totalPages = Math.ceil(total / take);

    await logToDatabase(null, "INFO", "Users fetched", userId, null, {
      totalUsers: total,
      returnedUsers: users.length,
      page: parseInt(page),
      totalPages,
      search: search || null,
    });

    res.status(200).json({
      success: true,
      message: "Users fetched successfully",
      users: users,
      pagination: {
        page: parseInt(page),
        limit: take,
        total,
        totalPages,
        hasNext: parseInt(page) < totalPages,
        hasPrev: parseInt(page) > 1,
      },
    });
  } catch (error) {
    console.error("Get users error:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

const deleteUser = async (req, res) => {
  try {
    const deleteById = req.userId;
    const { userId: userIdToDelete } = req.params;

    const user = await prisma.user.findUnique({
      where: { id: userIdToDelete },
    });

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    if (user.isDeleted) {
      return res.status(400).json({ message: "User is already deleted" });
    }

    // Soft delete - mark user as deleted instead of actually deleting
    await prisma.user.update({
      where: { id: userIdToDelete },
      data: { isDeleted: true },
    });

    logToDatabase(null, "INFO", "User soft deleted", deleteById, "DELETE", {
      userId: userIdToDelete,
      username: user.username,
      email: user.email,
    });

    res.status(200).json({ message: "User deleted successfully" });
  } catch (error) {
    logToDatabase(null, "ERROR", "Error deleting user", deleteById, "DELETE", {
      error: error.message,
    });
    res.status(500).json({ message: "Internal server error" });
  }
};

const updateUser = async (req, res) => {
  try {
    const userId = req.userId;
    const { userIdToUpdate, username, email, role } = req.body;
    const isValidUser = validateUserUpdate(req.body);
    if (!isValidUser) {
      return res.status(400).json({ message: "Invalid user data" });
    }
    const isUserExists = await prisma.user.findUnique({
      where: { id: userIdToUpdate },
    });
    if (!isUserExists) {
      return res.status(404).json({ message: "User not found" });
    }
    const isEmailExists = await prisma.user.findFirst({
      where: { email, id: { not: userIdToUpdate } },
    });
    if (isEmailExists) {
      return res.status(400).json({ message: "Email already in use" });
    }
    const isUsernameExists = await prisma.user.findFirst({
      where: { username, id: { not: userIdToUpdate } },
    });
    if (isUsernameExists) {
      return res.status(400).json({ message: "Username already in use" });
    }
    await prisma.user.update({
      where: { id: userIdToUpdate },
      data: { username, email, role },
    });
    logToDatabase(null, "INFO", "User updated", userId, "UPDATE", {
      userId: userIdToUpdate,
      username: username,
      email: email,
      role: role,
    });
    res.status(200).json({ message: "User updated successfully" });
  } catch (error) {
    logToDatabase(null, "ERROR", "Error updating user", userId, "UPDATE", {
      error: error.message,
    });
    res.status(500).json({ message: "Internal server error" });
  }
};

const changePassword = async (req, res) => {
  try {
    const userId = req.userId;
    const { currentPassword, newPassword, confirmNewPassword } = req.body;
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    const isPasswordValid = await bcrypt.compare(
      currentPassword,
      user.password
    );
    if (!isPasswordValid) {
      return res.status(401).json({ message: "Invalid credentials" });
    }
    if (newPassword.length < 8) {
      return res.status(400).json({
        message: "New password must be at least 8 characters long",
      });
    }
    if (newPassword !== confirmNewPassword) {
      return res.status(400).json({
        message: "New password and confirm new password do not match",
      });
    }

    // Check if new password is the same as current password
    const isSamePassword = await bcrypt.compare(newPassword, user.password);
    if (isSamePassword) {
      return res.status(400).json({
        message: "New password must be different from current password",
      });
    }
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({
      where: { id: userId },
      data: { password: hashedPassword },
    });
    logToDatabase(null, "INFO", "Password changed", userId, "UPDATE", {
      passwordChanged: true,
    });
    res.status(200).json({ message: "Password changed successfully" });
  } catch (error) {
    console.error("Change password error:", error);
    logToDatabase(null, "ERROR", "Error changing password", userId, "UPDATE", {
      error: error.message,
    });
    res.status(500).json({ message: "Internal server error" });
  }
};

const checkAuth = async (req, res) => {
  try {
    // Get user details
    const user = await prisma.user.findUnique({
      where: { id: req.userId },
      select: {
        id: true,
        username: true,
        email: true,
        role: true,
      },
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "User not found",
      });
    }

    res.status(200).json({
      success: true,
      message: "User is authenticated",
      user: user,
    });
  } catch (error) {
    console.error("Check auth error:", error);
    res.status(500).json({
      success: false,
      message: "Check auth failed",
      error: error.message,
    });
  }
};

module.exports = {
  login,
  createUser,
  logout,
  getUsers,
  deleteUser,
  updateUser,
  changePassword,
  checkAuth,
};
