const jwt = require("jsonwebtoken");
const config = require("../config/config");

const checkAuthMiddleware = (req, res, next) => {
  try {
    const token = req.cookies.authToken;
    if (!token) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    const userId = jwt.verify(token, config.jwt.secret);
    req.userId = userId;
    next();
  } catch (error) {
    return res.status(401).json({ message: "Unauthorized" });
  }
};

module.exports = checkAuthMiddleware;
