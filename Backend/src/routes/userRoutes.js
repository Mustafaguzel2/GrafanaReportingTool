const express = require("express");
const {
  login,
  createUser,
  logout,
  getUsers,
  deleteUser,
  updateUser,
  changePassword,
  checkAuth,
} = require("../controllers/userController");
const { getMyJobs, getMyJob } = require("../controllers/dbController");
const checkAuthMiddleware = require("../middlewares/checkAuth");
const checkAdmin = require("../middlewares/checkAdmin");
const { PrismaClient } = require("../generated/prisma");
const bcrypt = require("bcryptjs");

const prisma = new PrismaClient();
const router = express.Router();

// User authentication routes
router.post("/login", login);
router.post("/logout", checkAuthMiddleware, logout);
router.get("/check-auth", checkAuthMiddleware, checkAuth);

// User management routes (admin only)
router.post("/create-user", checkAuthMiddleware, checkAdmin, createUser);
router.get("/get-users", checkAuthMiddleware, checkAdmin, getUsers);
router.delete(
  "/delete-user/:userId",
  checkAuthMiddleware,
  checkAdmin,
  deleteUser
);
router.put("/update-user", checkAuthMiddleware, checkAdmin, updateUser);

// User profile routes
router.post("/change-password", checkAuthMiddleware, changePassword);

// User-specific job routes
router.get("/my-jobs", checkAuthMiddleware, getMyJobs);
router.get("/my-jobs/:id", checkAuthMiddleware, getMyJob);

module.exports = router;
