const { PrismaClient } = require("../generated/prisma");
const {
  validateJobData,
  validateEmailConfig,
  validateSftpConfig,
  handleError,
} = require("../utils/dbValidation");
const { logToDatabase } = require("../utils/logger");

const prisma = new PrismaClient();

// ===== JOB CONTROLLERS =====

// Create a new job
const createJob = async (req, res) => {
  try {
    const userId = req.userId; // Get user ID from auth middleware
    const jobData = req.body;
    
    await logToDatabase('SYSTEM', 'INFO', 'Creating new job', userId, 'CREATE', {
      dashboardId: jobData.dashboardId,
      companyName: jobData.companyName,
      deliveryMethod: jobData.deliveryMethod,
      cron: jobData.cron,
      dateRange: jobData.dateRange,
      reportMode: jobData.reportMode,
      panelId: jobData.panelId || null
    });

    // Validate job data
    const validationErrors = validateJobData(jobData);
    if (validationErrors.length > 0) {
      await logToDatabase('SYSTEM', 'WARNING', 'Job validation failed', userId, 'CREATE', { errors: validationErrors });
      return res.status(400).json({
        success: false,
        error: "Validation failed",
        details: validationErrors,
      });
    }

    // Extract email and SFTP configs from request
    const { emailConfig, sftpConfig, ...jobFields } = jobData;

    // Helper function to prepare SFTP config for database
    const prepareSftpConfig = (config) => {
      if (!config) return config;
      return {
        ...config,
        port: parseInt(config.port) || 22 // Convert port to integer, default to 22 if invalid
      };
    };

    // Create job with user association
    const job = await prisma.job.create({
      data: {
        ...jobFields,
        userId: userId, // Associate job with user
        emailConfig: emailConfig
          ? {
              create: emailConfig,
            }
          : undefined,
        sftpConfig: sftpConfig
          ? {
              create: prepareSftpConfig(sftpConfig),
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
        user: {
          select: {
            id: true,
            username: true,
            email: true,
            role: true
          }
        }
      },
    });

    await logToDatabase(job.id, 'INFO', 'Job created successfully', userId, 'CREATE', {
      jobId: job.id,
      dashboardId: job.dashboardId,
      companyName: job.companyName,
      isActive: job.isActive
    });

    // Schedule the job if it's active
    if (global.cronController && job.isActive) {
      await global.cronController.scheduleJob(job);
      await logToDatabase(job.id, 'INFO', 'Job scheduled in cron controller', userId, 'CREATE');
    }

    res.status(201).json({
      success: true,
      data: job,
      message: "Job created successfully",
    });
  } catch (error) {
    await handleError(res, error, "Create job");
  }
};

// Get a single job by ID
const getJob = async (req, res) => {
  try {
    const userId = req.userId;
    const { id } = req.params;

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { role: true }
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        error: "User not found"
      });
    }

    await logToDatabase('SYSTEM', 'INFO', 'Fetching job by ID', userId, null, { jobId: id });

    // Build where clause based on user role
    let whereClause = { id, isDeleted: false };
    
    // If user is not admin, only allow access to their own jobs
    if (user.role !== "ADMIN") {
      whereClause.userId = userId;
    }

    const job = await prisma.job.findFirst({
      where: whereClause,
      include: {
        emailConfig: true,
        sftpConfig: true,
        jobRuns: {
          orderBy: { startedAt: "desc" },
          take: 5,
        },
        user: {
          select: {
            id: true,
            username: true,
            email: true,
            role: true
          }
        }
      },
    });

    if (!job) {
      await logToDatabase('SYSTEM', 'WARNING', 'Job not found or access denied', userId, null, { jobId: id });
      return res.status(404).json({
        success: false,
        error: "Job not found or access denied",
      });
    }

    await logToDatabase('SYSTEM', 'INFO', 'Job retrieved successfully', userId, null, { 
      jobId: id,
      companyName: job.companyName,
      status: job.status,
      deliveryMethod: job.deliveryMethod,
      emailConfig: job.emailConfig,
      sftpConfig: job.sftpConfig,
      cron: job.cron,
      dateRange: job.dateRange,
    });

    res.json({
      success: true,
      data: job,
    });
  } catch (error) {
    await handleError(res, error, "Get job");
  }
};

// Get jobs with user-based filtering
const getJobs = async (req, res) => {
  try {
    const userId = req.userId;
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { role: true }
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        error: "User not found"
      });
    }

    const { searchTerm } = req.params;
    const {
      page = 1,
      limit = 5,
      status,
      deliveryMethod,
      companyName,
      isActive,
      sortBy = "createdAt",
      sortOrder = "desc",
    } = req.query;

    await logToDatabase('SYSTEM', 'INFO', 'Fetching jobs with filters', userId, null, {
      searchTerm,
      page,
      limit,
      status,
      deliveryMethod,
      companyName,
      isActive,
      sortBy,
      sortOrder,
      userRole: user.role
    });

    const skip = (parseInt(page) - 1) * parseInt(limit);

    // Build where clause based on user role
    let whereClause = {
      isDeleted: false,
    };

    // If user is not admin, only show their own jobs
    if (user.role !== "ADMIN") {
      whereClause.userId = userId;
    }

    if (searchTerm) {
      whereClause.OR = [
        { dashboardId: { contains: searchTerm } },
        { companyName: { contains: searchTerm } },
      ];
    }

    if (status) whereClause.status = status;
    if (deliveryMethod) whereClause.deliveryMethod = deliveryMethod;
    if (companyName)
      whereClause.companyName = { contains: companyName };
    if (isActive !== undefined) whereClause.isActive = isActive === "true";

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
        where: whereClause,
        include: {
          emailConfig: true,
          sftpConfig: true,
          user: {
            select: {
              id: true,
              username: true,
              email: true,
              role: true
            }
          },
          _count: {
            select: { jobRuns: true },
          },
        },
        orderBy,
        skip,
        take: parseInt(limit),
      }),
      prisma.job.count({ where: whereClause }),
    ]);

    const totalPages = Math.ceil(total / parseInt(limit));

    await logToDatabase('SYSTEM', 'INFO', 'Jobs retrieved successfully', userId, null, {
      totalJobs: total,
      returnedJobs: jobs.length,
      page,
      totalPages,
      userRole: user.role,
      hasFilters: !!(searchTerm || status || deliveryMethod || companyName || isActive !== undefined)
    });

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
    await handleError(res, error, "Get jobs");
  }
};

// Update a job with user permission check
const updateJob = async (req, res) => {
  try {
    const userId = req.userId;
    const { id } = req.params;
    const updateData = req.body;

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { role: true }
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        error: "User not found"
      });
    }

    await logToDatabase('SYSTEM', 'INFO', 'Updating job', userId, 'UPDATE', {
      jobId: id,
      updateFields: Object.keys(updateData),
      updateValues: updateData
    });

    // Check if job exists and user has permission
    let whereClause = { id, isDeleted: false };
    
    // If user is not admin, only allow access to their own jobs
    if (user.role !== "ADMIN") {
      whereClause.userId = userId;
    }

    const existingJob = await prisma.job.findFirst({
      where: whereClause,
      include: { emailConfig: true, sftpConfig: true },
    });

    if (!existingJob) {
      await logToDatabase('SYSTEM', 'WARNING', 'Job not found or access denied for update', userId, 'UPDATE', { jobId: id });
      return res.status(404).json({
        success: false,
        error: "Job not found or access denied",
      });
    }

    // Validate job data if provided
    if (Object.keys(updateData).length > 0) {
      await logToDatabase('SYSTEM', 'INFO', 'Validating update data', userId, 'UPDATE', { 
        jobId: id, 
        updateData: updateData,
        deliveryMethod: updateData.deliveryMethod,
        hasEmailConfig: !!updateData.emailConfig,
        hasSftpConfig: !!updateData.sftpConfig
      });
      
      const validationErrors = validateJobData(updateData, true); // true for update
      
      if (validationErrors.length > 0) {
        await logToDatabase('SYSTEM', 'WARNING', 'Job update validation failed', userId, 'UPDATE', { 
          jobId: id, 
          errors: validationErrors,
          updateData: updateData
        });
        return res.status(400).json({
          success: false,
          error: "Validation failed",
          details: validationErrors,
        });
      }
      
      await logToDatabase('SYSTEM', 'INFO', 'Update data validation passed', userId, 'UPDATE', { 
        jobId: id 
      });
    }

    // Extract email and SFTP configs from request
    const { emailConfig, sftpConfig, ...jobFields } = updateData;

    // Helper function to check if config object has meaningful data
    const hasConfigData = (config) => {
      return config && typeof config === 'object' && Object.values(config).some(val => val !== null && val !== undefined && val !== '');
    };

    // Helper function to prepare SFTP config for database
    const prepareSftpConfig = (config) => {
      if (!config) return config;
      return {
        ...config,
        port: parseInt(config.port) || 22 // Convert port to integer, default to 22 if invalid
      };
    };

    // Log the data being sent to Prisma
    await logToDatabase('SYSTEM', 'INFO', 'Attempting Prisma update', userId, 'UPDATE', {
      jobId: id,
      jobFields: jobFields,
      emailConfig: emailConfig,
      sftpConfig: sftpConfig,
      hasEmailConfig: hasConfigData(emailConfig),
      hasSftpConfig: hasConfigData(sftpConfig),
      sftpPortType: sftpConfig?.port ? typeof sftpConfig.port : 'undefined',
      sftpPortValue: sftpConfig?.port
    });

    // Update job and related configs
    let updatedJob;
    try {
      updatedJob = await prisma.job.update({
        where: { id },
        data: {
          ...jobFields,
          emailConfig: hasConfigData(emailConfig)
            ? {
                upsert: {
                  create: emailConfig,
                  update: emailConfig,
                },
              }
            : undefined,
          sftpConfig: hasConfigData(sftpConfig)
            ? {
                upsert: {
                  create: prepareSftpConfig(sftpConfig),
                  update: prepareSftpConfig(sftpConfig),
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
          user: {
            select: {
              id: true,
              username: true,
              email: true,
              role: true
            }
          }
        },
      });
    } catch (prismaError) {
      await logToDatabase('SYSTEM', 'ERROR', 'Prisma update failed', userId, 'UPDATE', {
        jobId: id,
        error: prismaError.message,
        code: prismaError.code,
        meta: prismaError.meta,
        sftpConfig: sftpConfig,
        preparedSftpConfig: hasConfigData(sftpConfig) ? prepareSftpConfig(sftpConfig) : null
      });
      throw prismaError;
    }

    await logToDatabase(id, 'INFO', 'Job updated successfully', userId, 'UPDATE', {
      jobId: id,
      updatedFields: Object.keys(updateData),
      previousStatus: existingJob.status,
      newStatus: updatedJob.status,
      previousIsActive: existingJob.isActive,
      newIsActive: updatedJob.isActive
    });

    // Notify cron controller to reschedule if needed
    if (global.cronController) {
      if (updateData.cron || updateData.isActive !== undefined) {
        await global.cronController.rescheduleJob(updatedJob);
        await logToDatabase(id, 'INFO', 'Job rescheduled in cron controller', userId, 'UPDATE');
      }
    }

    res.json({
      success: true,
      data: updatedJob,
      message: "Job updated successfully",
    });
  } catch (error) {
    await handleError(res, error, "Update job", req.params.id);
  }
};

// Delete a job with user permission check
const deleteJob = async (req, res) => {
  try {
    const userId = req.userId;
    const { id } = req.params;

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { role: true }
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        error: "User not found"
      });
    }

    await logToDatabase('SYSTEM', 'INFO', 'Deleting job', userId, 'DELETE', { jobId: id });

    // Check if job exists and user has permission
    let whereClause = { id, isDeleted: false };
    
    // If user is not admin, only allow access to their own jobs
    if (user.role !== "ADMIN") {
      whereClause.userId = userId;
    }

    const existingJob = await prisma.job.findFirst({
      where: whereClause,
    });

    if (!existingJob) {
      await logToDatabase('SYSTEM', 'WARNING', 'Job not found or access denied for deletion', userId, 'DELETE', { jobId: id });
      return res.status(404).json({
        success: false,
        error: "Job not found or access denied",
      });
    }

    // Soft delete the job
    await prisma.job.update({
      where: { id },
      data: { isDeleted: true, isActive: false },
    });

    await logToDatabase(id, 'INFO', 'Job soft deleted successfully', userId, 'DELETE', {
      jobId: id,
      companyName: existingJob.companyName,
      dashboardId: existingJob.dashboardId
    });

    // Unschedule the job from cron
    if (global.cronController) {
      await global.cronController.unscheduleJob(id);
      await logToDatabase(id, 'INFO', 'Job unscheduled from cron controller', userId, 'DELETE');
    }

    res.json({
      success: true,
      message: "Job deleted successfully",
    });
  } catch (error) {
    await handleError(res, error, "Delete job", req.params.id);
  }
};

// Toggle job active status with user permission check
const toggleJobStatus = async (req, res) => {
  try {
    const userId = req.userId;
    const { id } = req.params;

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { role: true }
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        error: "User not found"
      });
    }

    await logToDatabase('SYSTEM', 'INFO', 'Toggling job status', userId, 'UPDATE', { jobId: id });

    // Check if job exists and user has permission
    let whereClause = { id, isDeleted: false };
    
    // If user is not admin, only allow access to their own jobs
    if (user.role !== "ADMIN") {
      whereClause.userId = userId;
    }

    const job = await prisma.job.findFirst({
      where: whereClause,
    });

    if (!job) {
      await logToDatabase('SYSTEM', 'WARNING', 'Job not found or access denied for status toggle', userId, 'UPDATE', { jobId: id });
      return res.status(404).json({
        success: false,
        error: "Job not found or access denied",
      });
    }

    const updatedJob = await prisma.job.update({
      where: { id },
      data: { isActive: !job.isActive },
      include: {
        emailConfig: true,
        sftpConfig: true,
        user: {
          select: {
            id: true,
            username: true,
            email: true,
            role: true
          }
        }
      }
    });

    await logToDatabase(id, 'INFO', `Job status toggled to ${updatedJob.isActive ? 'active' : 'inactive'}`, userId, 'UPDATE', {
      jobId: id,
      previousStatus: job.isActive,
      newStatus: updatedJob.isActive,
      companyName: job.companyName
    });

    // Notify cron controller to reschedule
    if (global.cronController) {
      await global.cronController.rescheduleJob(updatedJob);
      await logToDatabase(id, 'INFO', 'Job rescheduled in cron controller after status toggle');
    }

    res.json({
      success: true,
      data: updatedJob,
      message: `Job ${
        updatedJob.isActive ? "activated" : "deactivated"
      } successfully`,
    });
  } catch (error) {
    await handleError(res, error, "Toggle job status", req.params.id);
  }
};

// ===== CONFIG CONTROLLERS =====

// Update email config with user permission check
const updateEmailConfig = async (req, res) => {
  try {
    const userId = req.userId;
    const { jobId } = req.params;
    const configData = req.body;

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { role: true }
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        error: "User not found"
      });
    }

    // Check if job exists and user has permission
    let whereClause = { id: jobId, isDeleted: false };
    
    // If user is not admin, only allow access to their own jobs
    if (user.role !== "ADMIN") {
      whereClause.userId = userId;
    }

    const job = await prisma.job.findFirst({
      where: whereClause,
    });

    if (!job) {
      await logToDatabase('SYSTEM', 'WARNING', 'Job not found or access denied for email config update', userId, 'UPDATE', { jobId });
      return res.status(404).json({
        success: false,
        error: "Job not found or access denied",
      });
    }

    await logToDatabase('SYSTEM', 'INFO', 'Updating email config', userId, 'UPDATE', { 
      jobId,
      recipient: configData.recipient,
      subject: configData.subject
    });

    // Validate email config
    const validationErrors = validateEmailConfig(configData.emailConfig);
    if (validationErrors.length > 0) {
      await logToDatabase('SYSTEM', 'WARNING', 'Email config validation failed', userId, 'UPDATE', { 
        jobId, 
        errors: validationErrors 
      });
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

    await logToDatabase(jobId, 'INFO', 'Email config updated successfully', userId, 'UPDATE', {
      jobId,
      recipient: emailConfig.recipient,
      subject: emailConfig.subject
    });

    res.json({
      success: true,
      data: emailConfig,
      message: "Email config updated successfully",
    });
  } catch (error) {
    await handleError(res, error, "Update email config", req.params.jobId);
  }
};

// Update SFTP config with user permission check
const updateSftpConfig = async (req, res) => {
  try {
    const userId = req.userId;
    const { jobId } = req.params;
    const configData = req.body;

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { role: true }
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        error: "User not found"
      });
    }

    // Check if job exists and user has permission
    let whereClause = { id: jobId, isDeleted: false };
    
    // If user is not admin, only allow access to their own jobs
    if (user.role !== "ADMIN") {
      whereClause.userId = userId;
    }

    const job = await prisma.job.findFirst({
      where: whereClause,
    });

    if (!job) {
      await logToDatabase('SYSTEM', 'WARNING', 'Job not found or access denied for SFTP config update', userId, 'UPDATE', { jobId });
      return res.status(404).json({
        success: false,
        error: "Job not found or access denied",
      });
    }

    await logToDatabase('SYSTEM', 'INFO', 'Updating SFTP config', userId, 'UPDATE', { 
      jobId,
      host: configData.host,
      port: configData.port,
      username: configData.username,
      path: configData.path
    });

    // Validate SFTP config
    const validationErrors = validateSftpConfig(configData.sftpConfig);
    if (validationErrors.length > 0) {
      await logToDatabase('SYSTEM', 'WARNING', 'SFTP config validation failed', userId, 'UPDATE', { 
        jobId, 
        errors: validationErrors 
      });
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

    await logToDatabase(jobId, 'INFO', 'SFTP config updated successfully', userId, 'UPDATE', {
      jobId,
      host: sftpConfig.host,
      port: sftpConfig.port,
      path: sftpConfig.path
    });

    res.json({
      success: true,
      data: sftpConfig,
      message: "SFTP config updated successfully",
    });
  } catch (error) {
    await handleError(res, error, "Update SFTP config", req.params.jobId);
  }
};

// Get current user's jobs only
const getMyJobs = async (req, res) => {
  try {
    const userId = req.userId;
    const {
      page = 1,
      limit = 10,
      search,
      status,
      deliveryMethod,
      companyName,
      isActive,
      sortBy = "createdAt",
      sortOrder = "desc",
    } = req.query;

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const take = parseInt(limit);

    // Build where clause for user's jobs only
    let whereClause = {
      userId: userId,
      isDeleted: false,
    };

    // Add filters
    if (search) {
      whereClause.OR = [
        { dashboardId: { contains: search } },
        { companyName: { contains: search } },
      ];
    }

    if (status) whereClause.status = status;
    if (deliveryMethod) whereClause.deliveryMethod = deliveryMethod;
    if (companyName) whereClause.companyName = { contains: companyName };
    if (isActive !== undefined) whereClause.isActive = isActive === "true";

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

    // Get user's jobs with pagination
    const [jobs, total] = await Promise.all([
      prisma.job.findMany({
        where: whereClause,
        include: {
          emailConfig: true,
          sftpConfig: true,
          jobRuns: {
            orderBy: { startedAt: "desc" },
            take: 5,
          },
          user: {
            select: {
              id: true,
              username: true,
              email: true,
              role: true
            }
          },
          _count: {
            select: { jobRuns: true },
          },
        },
        orderBy,
        skip,
        take,
      }),
      prisma.job.count({ where: whereClause }),
    ]);

    const totalPages = Math.ceil(total / take);
    const hasNext = page < totalPages;
    const hasPrev = page > 1;

    await logToDatabase('SYSTEM', 'INFO', 'User jobs fetched', userId, null, {
      totalJobs: jobs.length,
      filters: req.query
    });

    res.json({
      success: true,
      data: jobs,
      pagination: {
        page: parseInt(page),
        limit: take,
        total,
        totalPages,
        hasNext,
        hasPrev,
      },
    });
  } catch (error) {
    await handleError(res, error, "Get my jobs");
  }
};

// Get a single job by ID (user's own jobs only)
const getMyJob = async (req, res) => {
  try {
    const userId = req.userId;
    const { id } = req.params;

    const job = await prisma.job.findFirst({
      where: { 
        id, 
        userId: userId, // Only user's own jobs
        isDeleted: false 
      },
      include: {
        emailConfig: true,
        sftpConfig: true,
        jobRuns: {
          orderBy: { startedAt: "desc" },
        },
        user: {
          select: {
            id: true,
            username: true,
            email: true,
            role: true
          }
        }
      },
    });

    if (!job) {
      return res.status(404).json({
        success: false,
        error: "Job not found",
      });
    }

    await logToDatabase(id, 'INFO', 'User job fetched', userId, null);

    res.json({
      success: true,
      data: job,
    });
  } catch (error) {
    await handleError(res, error, "Get my job", req.params.id);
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
  // User-specific job controllers
  getMyJobs,
  getMyJob,
  // Config controllers
  updateEmailConfig,
  updateSftpConfig,
};
