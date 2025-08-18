const { PrismaClient } = require("../generated/prisma");
const {
  validateJobData,
  validateEmailConfig,
  validateSftpConfig,
  handleError,
} = require("../utils/dbValidation");

const prisma = new PrismaClient();

// ===== JOB CONTROLLERS =====

// Create a new job
const createJob = async (req, res) => {
  try {
    const jobData = req.body;

    // Validate job data
    const validationErrors = validateJobData(jobData);
    if (validationErrors.length > 0) {
      return res.status(400).json({
        success: false,
        error: "Validation failed",
        details: validationErrors,
      });
    }

    // Extract email and SFTP configs from request
    const { emailConfig, sftpConfig, ...jobFields } = jobData;

    // Create job with related configs
    const job = await prisma.job.create({
      data: {
        ...jobFields,
        emailConfig: emailConfig
          ? {
              create: emailConfig,
            }
          : undefined,
        sftpConfig: sftpConfig
          ? {
              create: sftpConfig,
            }
          : undefined,
      },
      include: {
        emailConfig: true,
        sftpConfig: true,
        jobRuns: {
          orderBy: { startedAt: "desc" },
          take: 5,
        },
      },
    });

    // Schedule the job if it's active
    if (global.cronController && job.isActive) {
      await global.cronController.scheduleJob(job);
    }

    res.status(201).json({
      success: true,
      data: job,
      message: "Job created successfully",
    });
  } catch (error) {
    handleError(res, error, "Create job");
  }
};

// Get a single job by ID
const getJob = async (req, res) => {
  try {
    const { id } = req.params;

    const job = await prisma.job.findUnique({
      where: { id },
      include: {
        emailConfig: true,
        sftpConfig: true,
        jobRuns: {
          orderBy: { startedAt: "desc" },
          take: 5,
        },
      },
    });

    if (!job) {
      return res.status(404).json({
        success: false,
        error: "Job not found",
      });
    }

    res.json({
      success: true,
      data: job,
    });
  } catch (error) {
    handleError(res, error, "Get job");
  }
};

// Get jobs with search and filtering
const getJobs = async (req, res) => {
  try {
    const { searchTerm } = req.params; // Get search term from path parameter (if provided)
    const {
      page = 1,
      limit = 10,
      status,
      deliveryMethod,
      companyName,
      isActive,
      sortBy = "createdAt",
      sortOrder = "desc",
    } = req.query;

    const skip = (parseInt(page) - 1) * parseInt(limit);

    // Build where clause
    const where = {
      isDeleted: false,
    };

    if (searchTerm) {
      where.OR = [
        { dashboardId: { contains: searchTerm, mode: "insensitive" } },
        { companyName: { contains: searchTerm, mode: "insensitive" } },
      ];
    }

    if (status) where.status = status;
    if (deliveryMethod) where.deliveryMethod = deliveryMethod;
    if (companyName)
      where.companyName = { contains: companyName, mode: "insensitive" };
    if (isActive !== undefined) where.isActive = isActive === "true";

    // Validate sort fields
    const allowedSortFields = [
      "createdAt",
      "updatedAt",
      "dashboardId",
      "companyName",
      "status",
      "lastRun",
      "nextRun",
    ];
    const sortField = allowedSortFields.includes(sortBy) ? sortBy : "createdAt";
    const orderBy = { [sortField]: sortOrder === "asc" ? "asc" : "desc" };

    // Get jobs with pagination
    const [jobs, total] = await Promise.all([
      prisma.job.findMany({
        where,
        include: {
          emailConfig: true,
          sftpConfig: true,
          _count: {
            select: { jobRuns: true },
          },
        },
        orderBy,
        skip,
        take: parseInt(limit),
      }),
      prisma.job.count({ where }),
    ]);

    const totalPages = Math.ceil(total / parseInt(limit));

    res.json({
      success: true,
      data: jobs,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        totalPages,
        hasNext: parseInt(page) < totalPages,
        hasPrev: parseInt(page) > 1,
      },
    });
  } catch (error) {
    handleError(res, error, "Get jobs");
  }
};

// Update a job
const updateJob = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    // Check if job exists
    const existingJob = await prisma.job.findUnique({
      where: { id },
      include: { emailConfig: true, sftpConfig: true },
    });

    if (!existingJob) {
      return res.status(404).json({
        success: false,
        error: "Job not found",
      });
    }

    // Validate job data if provided
    if (Object.keys(updateData).length > 0) {
      const validationErrors = validateJobData(updateData);
      if (validationErrors.length > 0) {
        return res.status(400).json({
          success: false,
          error: "Validation failed",
          details: validationErrors,
        });
      }
    }

    // Extract email and SFTP configs from request
    const { emailConfig, sftpConfig, ...jobFields } = updateData;

    // Update job and related configs
    const updatedJob = await prisma.job.update({
      where: { id },
      data: {
        ...jobFields,
        emailConfig: emailConfig
          ? {
              upsert: {
                create: emailConfig,
                update: emailConfig,
              },
            }
          : undefined,
        sftpConfig: sftpConfig
          ? {
              upsert: {
                create: sftpConfig,
                update: sftpConfig,
              },
            }
          : undefined,
      },
      include: {
        emailConfig: true,
        sftpConfig: true,
        jobRuns: {
          orderBy: { startedAt: "desc" },
          take: 5,
        },
      },
    });

    // Notify cron controller to reschedule if needed
    if (global.cronController) {
      if (updateData.cron || updateData.isActive !== undefined) {
        await global.cronController.rescheduleJob(updatedJob);
      }
    }

    res.json({
      success: true,
      data: updatedJob,
      message: "Job updated successfully",
    });
  } catch (error) {
    handleError(res, error, "Update job");
  }
};

// Delete a job (soft delete)
const deleteJob = async (req, res) => {
  try {
    const { id } = req.params;

    // Check if job exists
    const existingJob = await prisma.job.findUnique({
      where: { id },
    });

    if (!existingJob) {
      return res.status(404).json({
        success: false,
        error: "Job not found",
      });
    }

    // Soft delete the job
    await prisma.job.update({
      where: { id },
      data: { isDeleted: true, isActive: false },
    });

    // Unschedule the job from cron
    if (global.cronController) {
      await global.cronController.unscheduleJob(id);
    }

    res.json({
      success: true,
      message: "Job deleted successfully",
    });
  } catch (error) {
    handleError(res, error, "Delete job");
  }
};

// Toggle job active status
const toggleJobStatus = async (req, res) => {
  try {
    const { id } = req.params;

    const job = await prisma.job.findUnique({
      where: { id },
    });

    if (!job) {
      return res.status(404).json({
        success: false,
        error: "Job not found",
      });
    }

    const updatedJob = await prisma.job.update({
      where: { id },
      data: { isActive: !job.isActive },
      include: {
        emailConfig: true,
        sftpConfig: true
      }
    });

    // Notify cron controller to reschedule
    if (global.cronController) {
      await global.cronController.rescheduleJob(updatedJob);
    }

    res.json({
      success: true,
      data: updatedJob,
      message: `Job ${
        updatedJob.isActive ? "activated" : "deactivated"
      } successfully`,
    });
  } catch (error) {
    handleError(res, error, "Toggle job status");
  }
};

// ===== CONFIG CONTROLLERS =====

// Update email config
const updateEmailConfig = async (req, res) => {
  try {
    const { jobId } = req.params;
    const configData = req.body;

    // Validate email config
    const validationErrors = validateEmailConfig(configData);
    if (validationErrors.length > 0) {
      return res.status(400).json({
        success: false,
        error: "Validation failed",
        details: validationErrors,
      });
    }

    const emailConfig = await prisma.emailConfig.upsert({
      where: { jobId },
      update: configData,
      create: {
        jobId,
        ...configData,
      },
    });

    res.json({
      success: true,
      data: emailConfig,
      message: "Email config updated successfully",
    });
  } catch (error) {
    handleError(res, error, "Update email config");
  }
};

// Update SFTP config
const updateSftpConfig = async (req, res) => {
  try {
    const { jobId } = req.params;
    const configData = req.body;

    // Validate SFTP config
    const validationErrors = validateSftpConfig(configData);
    if (validationErrors.length > 0) {
      return res.status(400).json({
        success: false,
        error: "Validation failed",
        details: validationErrors,
      });
    }

    const sftpConfig = await prisma.sftpConfig.upsert({
      where: { jobId },
      update: configData,
      create: {
        jobId,
        ...configData,
      },
    });

    res.json({
      success: true,
      data: sftpConfig,
      message: "SFTP config updated successfully",
    });
  } catch (error) {
    handleError(res, error, "Update SFTP config");
  }
};

module.exports = {
  // Job controllers
  createJob,
  getJob,
  getJobs,
  updateJob,
  deleteJob,
  toggleJobStatus,
  // Config controllers
  updateEmailConfig,
  updateSftpConfig,
};
