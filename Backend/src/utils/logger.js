const { PrismaClient } = require("../generated/prisma");

const prisma = new PrismaClient();

// Centralized logging function
const logToDatabase = async (
  jobId,
  level,
  message,
  userId = null,
  action = null,
  details = null
) => {
  try {
    const logData = {
      level,
      message,
      details: details ? JSON.stringify(details) : null,
      timestamp: new Date(),
      createdBy: userId || null,
      updatedBy: userId || null,
    };

    // Only include jobId if it's not "SYSTEM" and not null
    if (jobId && jobId !== "SYSTEM") {
      logData.jobId = jobId;
    }

    // Only include action if it's provided, otherwise let Prisma use the default
    if (action) {
      logData.action = action;
    }

    await prisma.jobLog.create({
      data: logData,
    });
  } catch (error) {
    // Fallback to console if database logging fails
    console.error("Failed to log to database:", error);
    console.log(`[${level}] ${jobId || "SYSTEM"}: ${message}`, details);
  }
};

// Enhanced error handler with database logging
const handleError = async (
  res,
  error,
  operation = "Database operation",
  jobId = null
) => {
  const errorDetails = {
    message: error.message,
    code: error.code,
    stack: error.stack,
    operation,
  };

  await logToDatabase(
    jobId || "SYSTEM",
    "ERROR",
    `${operation} failed`,
    null,
    null,
    errorDetails
  );

  if (error.code === "P2002") {
    return res.status(409).json({
      success: false,
      error: "Duplicate entry found",
      details: error.meta?.target || "Unknown field",
    });
  }

  if (error.code === "P2025") {
    return res.status(404).json({
      success: false,
      error: "Record not found",
    });
  }

  return res.status(500).json({
    success: false,
    error: "Internal server error",
    details:
      process.env.NODE_ENV === "development"
        ? error.message
        : "Something went wrong",
  });
};

// Log levels for different types of operations
const logLevels = {
  INFO: "INFO",
  WARNING: "WARNING",
  ERROR: "ERROR",
  DEBUG: "DEBUG",
};

module.exports = {
  logToDatabase,
  handleError,
  logLevels,
};
