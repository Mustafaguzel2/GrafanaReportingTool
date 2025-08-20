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
    const jobData = req.body;
    
    await logToDatabase('SYSTEM', 'INFO', 'Creating new job', {
      dashboardId: jobData.dashboardId,
      companyName: jobData.companyName,
      deliveryMethod: jobData.deliveryMethod,
      cron: jobData.cron,
      dateRange: jobData.dateRange
    });

    // Validate job data
    const validationErrors = validateJobData(jobData);
    if (validationErrors.length > 0) {
      await logToDatabase('SYSTEM', 'WARNING', 'Job validation failed', { errors: validationErrors });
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
      },
    });

    await logToDatabase(job.id, 'INFO', 'Job created successfully', {
      jobId: job.id,
      dashboardId: job.dashboardId,
      companyName: job.companyName,
      isActive: job.isActive
    });

    // Schedule the job if it's active
    if (global.cronController && job.isActive) {
      await global.cronController.scheduleJob(job);
      await logToDatabase(job.id, 'INFO', 'Job scheduled in cron controller');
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
    const { id } = req.params;
    
    await logToDatabase('SYSTEM', 'INFO', 'Fetching job by ID', { jobId: id });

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
      await logToDatabase('SYSTEM', 'WARNING', 'Job not found', { jobId: id });
      return res.status(404).json({
        success: false,
        error: "Job not found",
      });
    }

    await logToDatabase('SYSTEM', 'INFO', 'Job retrieved successfully', { 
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

// Get jobs with search and filtering
const getJobs = async (req, res) => {
  try {
    const { searchTerm } = req.params;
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

    await logToDatabase('SYSTEM', 'INFO', 'Fetching jobs with filters', {
      searchTerm,
      page,
      limit,
      status,
      deliveryMethod,
      companyName,
      isActive,
      sortBy,
      sortOrder
    });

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

    await logToDatabase('SYSTEM', 'INFO', 'Jobs retrieved successfully', {
      totalJobs: total,
      returnedJobs: jobs.length,
      page,
      totalPages,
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

// Update a job
const updateJob = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    await logToDatabase('SYSTEM', 'INFO', 'Updating job', {
      jobId: id,
      updateFields: Object.keys(updateData),
      updateValues: updateData
    });

    // Check if job exists
    const existingJob = await prisma.job.findUnique({
      where: { id },
      include: { emailConfig: true, sftpConfig: true },
    });

    if (!existingJob) {
      await logToDatabase('SYSTEM', 'WARNING', 'Job not found for update', { jobId: id });
      return res.status(404).json({
        success: false,
        error: "Job not found",
      });
    }

    // Validate job data if provided
    if (Object.keys(updateData).length > 0) {
      await logToDatabase('SYSTEM', 'INFO', 'Validating update data', { 
        jobId: id, 
        updateData: updateData,
        deliveryMethod: updateData.deliveryMethod,
        hasEmailConfig: !!updateData.emailConfig,
        hasSftpConfig: !!updateData.sftpConfig
      });
      
      const validationErrors = validateJobData(updateData, true); // true for update
      
      if (validationErrors.length > 0) {
        await logToDatabase('SYSTEM', 'WARNING', 'Job update validation failed', { 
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
      
      await logToDatabase('SYSTEM', 'INFO', 'Update data validation passed', { 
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
    await logToDatabase('SYSTEM', 'INFO', 'Attempting Prisma update', {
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
        },
      });
    } catch (prismaError) {
      await logToDatabase('SYSTEM', 'ERROR', 'Prisma update failed', {
        jobId: id,
        error: prismaError.message,
        code: prismaError.code,
        meta: prismaError.meta,
        sftpConfig: sftpConfig,
        preparedSftpConfig: hasConfigData(sftpConfig) ? prepareSftpConfig(sftpConfig) : null
      });
      throw prismaError;
    }

    await logToDatabase(id, 'INFO', 'Job updated successfully', {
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
        await logToDatabase(id, 'INFO', 'Job rescheduled in cron controller');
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

// Delete a job (soft delete)
const deleteJob = async (req, res) => {
  try {
    const { id } = req.params;

    await logToDatabase('SYSTEM', 'INFO', 'Deleting job', { jobId: id });

    // Check if job exists
    const existingJob = await prisma.job.findUnique({
      where: { id },
    });

    if (!existingJob) {
      await logToDatabase('SYSTEM', 'WARNING', 'Job not found for deletion', { jobId: id });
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

    await logToDatabase(id, 'INFO', 'Job soft deleted successfully', {
      jobId: id,
      companyName: existingJob.companyName,
      dashboardId: existingJob.dashboardId
    });

    // Unschedule the job from cron
    if (global.cronController) {
      await global.cronController.unscheduleJob(id);
      await logToDatabase(id, 'INFO', 'Job unscheduled from cron controller');
    }

    res.json({
      success: true,
      message: "Job deleted successfully",
    });
  } catch (error) {
    await handleError(res, error, "Delete job", req.params.id);
  }
};

// Toggle job active status
const toggleJobStatus = async (req, res) => {
  try {
    const { id } = req.params;

    await logToDatabase('SYSTEM', 'INFO', 'Toggling job status', { jobId: id });

    const job = await prisma.job.findUnique({
      where: { id },
    });

    if (!job) {
      await logToDatabase('SYSTEM', 'WARNING', 'Job not found for status toggle', { jobId: id });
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

    await logToDatabase(id, 'INFO', `Job status toggled to ${updatedJob.isActive ? 'active' : 'inactive'}`, {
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

// Update email config
const updateEmailConfig = async (req, res) => {
  try {
    const { jobId } = req.params;
    const configData = req.body;

    await logToDatabase('SYSTEM', 'INFO', 'Updating email config', { 
      jobId,
      recipient: configData.recipient,
      subject: configData.subject
    });

    // Validate email config
    const validationErrors = validateEmailConfig(configData.emailConfig);
    if (validationErrors.length > 0) {
      await logToDatabase('SYSTEM', 'WARNING', 'Email config validation failed', { 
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

    await logToDatabase(jobId, 'INFO', 'Email config updated successfully', {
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

// Update SFTP config
const updateSftpConfig = async (req, res) => {
  try {
    const { jobId } = req.params;
    const configData = req.body;

    await logToDatabase('SYSTEM', 'INFO', 'Updating SFTP config', { 
      jobId,
      host: configData.host,
      port: configData.port,
      username: configData.username,
      path: configData.path
    });

    // Validate SFTP config
    const validationErrors = validateSftpConfig(configData.sftpConfig);
    if (validationErrors.length > 0) {
      await logToDatabase('SYSTEM', 'WARNING', 'SFTP config validation failed', { 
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

    await logToDatabase(jobId, 'INFO', 'SFTP config updated successfully', {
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
