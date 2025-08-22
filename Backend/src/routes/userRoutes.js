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
const checkAuthMiddleware = require("../middlewares/checkAuth");
const checkAdmin = require("../middlewares/checkAdmin");

const router = express.Router();

router.post("/login", login);
router.post("/create-user", checkAuthMiddleware, checkAdmin, createUser);
router.post("/logout", checkAuthMiddleware, logout);
router.get("/get-users", checkAuthMiddleware, checkAdmin, getUsers);
router.delete(
  "/delete-user/:userId",
  checkAuthMiddleware,
  checkAdmin,
  deleteUser
);
router.put("/update-user", checkAuthMiddleware, checkAdmin, updateUser);
router.post(
  "/change-password",
  checkAuthMiddleware,
  checkAdmin,
  changePassword
);
router.get("/check-auth", checkAuthMiddleware, checkAuth);

export default router;
