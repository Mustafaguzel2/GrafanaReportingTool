const jwt = require("jsonwebtoken");
const config = require("../config/config");

const checkAuthMiddleware = (req, res, next) => {
  try {
    // Check for token in cookies first (for httpOnly cookies)
    let token = req.cookies.authToken;
    
    // If not in cookies, check Authorization header (for localStorage tokens)
    if (!token && req.headers.authorization) {
      const authHeader = req.headers.authorization;
      if (authHeader.startsWith('Bearer ')) {
        token = authHeader.substring(7); // Remove 'Bearer ' prefix
      }
    }
    
    if (!token) {
      return res.status(401).json({ 
        success: false,
        message: "Unauthorized - No token provided" 
      });
    }
    
    const decoded = jwt.verify(token, config.jwt.secret);
    req.userId = decoded.userId; // Extract userId from the decoded token
    next();
  } catch (error) {
    console.error("Auth middleware error:", error);
    return res.status(401).json({ 
      success: false,
      message: "Unauthorized - Invalid token" 
    });
  }
};

module.exports = checkAuthMiddleware;
