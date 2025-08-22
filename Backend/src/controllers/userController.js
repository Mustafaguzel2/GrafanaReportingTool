const jwt = require("jsonwebtoken");
const config = require("../config/config");
const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcrypt");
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
    const isUserExists = await prisma.user.findUnique({
      where: { email },
    });
    if (isUserExists) {
      return res.status(400).json({ message: "User already exists" });
    }
    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: { username, email, password: hashedPassword, role },
    });
    logToDatabase("USER", "INFO", "User created", userId, "CREATE", {
      username: user.username,
      email: user.email,
      role: user.role,
    });
    res.status(201).json({ message: "User created successfully" });
  } catch (error) {
    logToDatabase("USER", "ERROR", "Error creating user", userId, "CREATE", {
      error: error.message,
    });
    res.status(500).json({ message: "Internal server error" });
  }
};

const login = async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await prisma.user.findUnique({
      where: { email },
    });
    if (!user) {
      return res.status(401).json({ message: "Invalid credentials" });
    }
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return res.status(401).json({ message: "Invalid credentials" });
    }
    const token = jwt.sign({ userId: user.id }, config.jwt.secret, {
      expiresIn: config.jwt.expiresIn,
    });
    res.cookie("authToken", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      maxAge: config.jwt.expiresIn,
    });
    res.status(200).json({ message: "Login successful" });
  } catch (error) {
    res.status(500).json({ message: "Internal server error" });
  }
};

const logout = async (req, res) => {
  try {
    res.cookie("authToken", "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      maxAge: 0,
    });
    res.status(200).json({ message: "Logout successful" });
  } catch (error) {
    res.status(500).json({ message: "Internal server error" });
  }
};

const getUsers = async (req, res) => {
  try {
    const userId = req.userId;
    const users = await prisma.user.findMany({
      select: {
        id: true,
        username: true,
        email: true,
        role: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    });
    logToDatabase("USER", "INFO", "Users fetched", userId, "GET");
    res
      .status(200)
      .json({ message: "Users fetched successfully", users: users });
  } catch (error) {
    res.status(500).json({ message: "Internal server error" });
  }
};

const deleteUser = async (req, res) => {
  try {
    const userId = req.userId;
    const { userIdToDelete } = req.params;
    const user = await prisma.user.findUnique({
      where: { id: userIdToDelete },
    });
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    await prisma.user.delete({
      where: { id: userIdToDelete },
    });
    logToDatabase("USER", "INFO", "User deleted", userId, "DELETE");
    res.status(200).json({ message: "User deleted successfully" });
  } catch (error) {
    logToDatabase("USER", "ERROR", "Error deleting user", userId, "DELETE", {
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
    await prisma.user.update({
      where: { id: userIdToUpdate },
      data: { username, email, role },
    });
    logToDatabase("USER", "INFO", "User updated", userId, "UPDATE", {
      userId: userIdToUpdate,
      username: username,
      email: email,
      role: role,
    });
    res.status(200).json({ message: "User updated successfully" });
  } catch (error) {
    logToDatabase("USER", "ERROR", "Error updating user", userId, "UPDATE", {
      error: error.message,
    });
    res.status(500).json({ message: "Internal server error" });
  }
};

const changePassword = async (req, res) => {
  try {
    const userId = req.userId;
    const { oldPassword, newPassword } = req.body;
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    const isPasswordValid = await bcrypt.compare(oldPassword, user.password);
    if (!isPasswordValid) {
      return res.status(401).json({ message: "Invalid credentials" });
    }
    if (newPassword.length < 8) {
      return res.status(400).json({
        message: "New password must be at least 8 characters long",
      });
    }
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({
      where: { id: userId },
      data: { password: hashedPassword },
    });
    logToDatabase("USER", "INFO", "Password changed", userId, "UPDATE", {
      oldPassword: oldPassword,
      newPassword: newPassword,
    });
    res.status(200).json({ message: "Password changed successfully" });
  } catch (error) {
    res.status(500).json({ message: "Internal server error" });
  }
};

const checkAuth = async (req, res) => {
  try {
    res.status(200).json({
      success: true,
      message: "User is authenticated",
      user: req.user,
    });
    return;
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Check auth failed",
      error: error,
    });
    return;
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
