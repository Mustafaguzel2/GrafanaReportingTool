const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

const checkAdmin = async (req, res, next) => {
  const userId = req.userId;
  if (!userId) {
    return res.status(401).json({ message: "Unauthorized" });
  }
  const user = await prisma.user.findUnique({
    where: { id: userId },
  });
  if (!user) {
    return res.status(401).json({ message: "Unauthorized" });
  }
  if (user.role !== "ADMIN") {
    return res.status(401).json({ message: "Unauthorized" });
  }
  next();
};

module.exports = checkAdmin;
