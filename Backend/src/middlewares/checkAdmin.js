const { PrismaClient } = require("../generated/prisma");

const prisma = new PrismaClient();

const checkAdmin = async (req, res, next) => {
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ 
        success: false,
        message: "Unauthorized - No user ID" 
      });
    }
    
    const user = await prisma.user.findUnique({
      where: { id: userId },
    });
    
    if (!user) {
      return res.status(401).json({ 
        success: false,
        message: "Unauthorized - User not found" 
      });
    }
    
    if (user.role !== "ADMIN") {
      return res.status(403).json({ 
        success: false,
        message: "Forbidden - Admin access required" 
      });
    }
    
    next();
  } catch (error) {
    console.error("Admin check error:", error);
    return res.status(500).json({ 
      success: false,
      message: "Internal server error during admin check" 
    });
  }
};

module.exports = checkAdmin;
