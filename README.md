# 📊 Grafana PDF Exporter

A robust, enterprise-grade solution for automatically exporting Grafana dashboards to PDF with scheduled delivery via email or SFTP. Built with Node.js, React, and PostgreSQL.

## 🚀 Features

### ✨ Core Features

- **🔄 Automated PDF Generation**: Convert Grafana dashboards to high-quality PDF reports
- **⏰ Cron Job Scheduling**: Schedule reports with flexible cron expressions
- **📧 Email Delivery**: Send reports via SMTP with professional HTML templates
- **📁 SFTP Upload**: Automatically upload reports to SFTP servers
- **🎯 Smart Date Ranges**: Support for both absolute and relative date ranges
- **🛡️ Retry Mechanism**: Automatic retry with exponential backoff
- **📊 Comprehensive Logging**: Complete audit trail and monitoring
- **🔒 Concurrency Control**: Manage up to 100 simultaneous jobs
- **🔄 Self-Healing**: Automatic recovery on server restart

### 🎨 Frontend Features

- **📱 Modern UI**: Clean, responsive interface built with React and Tailwind CSS
- **🔍 Advanced Search**: Search and filter jobs by various criteria
- **✏️ Inline Editing**: Edit job configurations directly in the interface
- **📈 Real-time Updates**: Live status updates and job monitoring
- **🌙 Dark/Light Theme**: Toggle between themes
- **📋 Form Validation**: Comprehensive client-side validation

### 🔧 Backend Features

- **🏗️ RESTful API**: Complete REST API with comprehensive documentation
- **🗄️ PostgreSQL Database**: Robust data persistence with Prisma ORM
- **🐳 Docker Support**: Containerized deployment with Docker Compose
- **📝 Cron Expression Validation**: Real-time cron expression validation
- **🔐 Security Headers**: Built-in security with Helmet.js
- **📊 Health Monitoring**: Comprehensive health checks and monitoring

## 🏗️ Architecture

``` arch
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Frontend      │    │   Backend API   │    │   Grafana       │
│   (React/Vite)  │◄──►│   (Node.js)     │◄──►│   Dashboard     │
└─────────────────┘    └─────────────────┘    └─────────────────┘
         │                       │                       │
         ▼                       ▼                       ▼
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Email/SFTP    │    │   Cron Scheduler│    │   PDF Generator │
│   Delivery      │    │   (node-cron)   │    │   (Puppeteer)   │
└─────────────────┘    └─────────────────┘    └─────────────────┘
         │                       │                       │
         ▼                       ▼                       ▼
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   PostgreSQL    │    │   Job Registry  │    │   File Storage  │
│   Database      │    │   (In-Memory)   │    │   (Local/Cloud) │
└─────────────────┘    └─────────────────┘    └─────────────────┘
```

## 📋 Prerequisites

- **Node.js** 18+
- **PostgreSQL** 12+
- **Docker** & **Docker Compose** (for containerized deployment)
- **Grafana** instance with dashboard access
- **SMTP Server** (for email delivery)
- **SFTP Server** (for file uploads)

## 🌐 Production Deployment with Nginx (Recommended)

For production deployments, we **highly recommend** using the Nginx reverse proxy setup. This approach:

- ✅ **Eliminates CORS issues** - Frontend and backend served from same origin
- ✅ **Single port deployment** - Only port 80/443 needs to be open
- ✅ **Enhanced security** - Backend not directly exposed
- ✅ **SSL/TLS ready** - Easy to add HTTPS support

**See [NGINX_SETUP.md](NGINX_SETUP.md) for detailed setup instructions.**

Quick start with Nginx:
```bash
# Update environment variables
VITE_BACKEND_URL=/api
NGINX_PORT=80

# Start with Nginx reverse proxy
docker-compose -f docker-compose.prod.yml up -d --build
```

## 🚀 Quick Start

### 1. Clone the Repository

```bash
git clone <repository-url>
cd GrafanaPdfExporter_withoutAuth
```

### 2. Environment Setup

#### Backend Configuration

```bash
cd Backend
cp env.example .env
```

Edit `.env` with your configuration:

```env
# Grafana Configuration
GRAFANA_USER=admin
GRAFANA_PASSWORD=your-password
GRAFANA_URL=http://your-grafana-instance:3000

# Server Configuration
EXPORT_SERVER_PORT=3001
TIMEZONE=UTC

# Auth / Cookie Configuration
COOKIE_SECURE=true

# Database Configuration
DATABASE_URL="postgresql://username:password@localhost:5432/grafana_pdf_exporter"

# Email Configuration (Optional)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
FROM_EMAIL=your-email@gmail.com

# PDF Generation Settings
PDF_WIDTH_PX=2400
FORCE_KIOSK_MODE=true
NAVIGATION_TIMEOUT=120000
DEBUG_MODE=true
```

> **Note:** Keep `COOKIE_SECURE=true` for HTTPS deployments. Set it to `false` only if your environment serves the app over plain HTTP so that login cookies can be stored by the browser.

#### Frontend Configuration

```bash
cd Frontend
cp env.example .env
```

Edit `.env`:

```env
VITE_BACKEND_URL=http://localhost:3001
TIMEZONE=UTC
```

### 3. Database Setup

```bash
cd Backend
npm install
npx prisma generate
npx prisma migrate dev
```

### 4. Start the Application

#### Development Mode

```bash
# Terminal 1 - Backend
cd Backend
npm run dev

# Terminal 2 - Frontend
cd Frontend
npm run dev
```

#### Production Mode with Docker

```bash
# Make the script executable
chmod +x docker-run.sh

# Start the application
./docker-run.sh start
```

### 5. Access the Application

- **Frontend**: <http://localhost:5173>
- **Backend API**: <http://localhost:3001>
- **API Documentation**: <http://localhost:3001/docs>

## 📖 Usage Guide

### Creating a Job

1. **Navigate to the Schedule tab** in the frontend
2. **Fill in the job details**:
   - **Dashboard ID**: Your Grafana dashboard ID
   - **Company Name**: Name for the report
   - **Date Range**: Choose from predefined options or enter custom range
   - **Cron Expression**: Schedule (e.g., `0 9 * * 1` for every Monday at 9 AM)
   - **Delivery Method**: Choose Email or SFTP

3. **Configure delivery settings**:
   - **Email**: Recipient, subject, and body template
   - **SFTP**: Server details and upload path

4. **Submit the job** - it will be automatically scheduled

### Managing Jobs

- **View all jobs** in the Jobs table
- **Search and filter** jobs by various criteria
- **Edit job configurations** inline
- **Toggle job status** (active/inactive)
- **Delete jobs** (soft delete)

### Monitoring

- **Real-time status** updates
- **Job execution logs** in the database
- **Health checks** via API endpoints
- **Error notifications** via email

## 🔧 API Reference

### Core Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/health` | Health check |
| `GET` | `/cron/health` | Cron system health |
| `GET` | `/cron/status` | Cron system status |
| `POST` | `/jobs` | Create new job |
| `GET` | `/jobs` | List jobs with pagination |
| `GET` | `/jobs/:id` | Get job details |
| `PUT` | `/jobs/:id` | Update job |
| `DELETE` | `/jobs/:id` | Delete job |
| `PATCH` | `/jobs/:id/toggle` | Toggle job status |
| `GET` | `/stats` | Get dashboard statistics |

### Job Model

```typescript
interface Job {
  id: string;
  dashboardId: string;
  companyName: string;
  dateRange: string;
  cron: string;
  deliveryMethod: "EMAIL" | "SFTP";
  status: "PENDING" | "RUNNING" | "COMPLETED" | "FAILED" | "CANCELLED";
  isActive: boolean;
  retryCount: number;
  consecutiveFailures: number;
  lastSuccessfulRun?: Date;
  createdAt: Date;
  updatedAt: Date;
  emailConfig?: EmailConfig;
  sftpConfig?: SftpConfig;
  jobRuns: JobRun[];
}
```

For complete API documentation, see [API_DOCUMENTATION.md](Backend/API_DOCUMENTATION.md).

## 🗄️ Database Schema

### Core Tables

- **`Job`**: Main job configuration and status
- **`EmailConfig`**: Email delivery settings
- **`SftpConfig`**: SFTP upload settings
- **`JobRun`**: Individual job execution records
- **`JobLog`**: Comprehensive logging and audit trail

### Key Features

- **Soft Deletes**: Jobs are marked as deleted rather than removed
- **Audit Trail**: Complete history of all job executions
- **Indexing**: Optimized queries for performance
- **Relationships**: Proper foreign key constraints

## 🐳 Docker Deployment

### Production Deployment (with Nginx Reverse Proxy - Recommended)

```bash
# Configure environment for Nginx setup
cp env.production .env
# Edit .env and set:
# NGINX_PORT=80
# VITE_BACKEND_URL=/api

# Build and start services (includes Nginx)
docker-compose -f docker-compose.prod.yml up -d --build

# View logs
docker-compose -f docker-compose.prod.yml logs -f

# Stop services
docker-compose -f docker-compose.prod.yml down
```

**Access the application**: `http://your-server-ip` (single port!)

For detailed Nginx setup and configuration, see **[NGINX_SETUP.md](NGINX_SETUP.md)**

### Alternative: Direct Deployment (without Nginx)

If you prefer direct access to backend and frontend (not recommended for production):

```bash
# In .env, set:
# VITE_BACKEND_URL=http://your-server-ip:3001
# CORS_ALLOWED_ORIGINS=http://your-server-ip:5173

# Start only backend and frontend
docker-compose -f docker-compose.prod.yml up -d backend frontend
```

**Note**: This approach requires opening multiple ports and proper CORS configuration.

### Docker Management Script

Use the provided script for easy management:

```bash
# Start application
./docker-run.sh start

# View logs
./docker-run.sh logs

# Stop services
./docker-run.sh stop

# Run migrations
./docker-run.sh migrate

# Clean up everything
./docker-run.sh cleanup
```

## 🔧 Configuration Options

### PDF Generation Settings

| Variable | Default | Description |
|----------|---------|-------------|
| `PDF_WIDTH_PX` | 2400 | PDF width in pixels |
| `PDF_HEIGHT_PX` | 400 | Initial viewport height |
| `FORCE_KIOSK_MODE` | true | Force kiosk mode for clean PDFs |
| `NAVIGATION_TIMEOUT` | 120000 | Page navigation timeout (ms) |
| `EXTRACT_DATE_AND_DASHBOARD_NAME_FROM_HTML_PANEL_ELEMENTS` | true | Extract metadata from HTML |

### Cron System Settings

| Variable | Default | Description |
|----------|---------|-------------|
| `MAX_CONCURRENT_JOBS` | 100 | Maximum simultaneous jobs |
| `RETRY_ATTEMPTS` | 3 | Number of retry attempts |
| `RETRY_DELAY_BASE` | 60000 | Base retry delay (ms) |

### Email Settings

| Variable | Description |
|----------|-------------|
| `SMTP_HOST` | SMTP server hostname |
| `SMTP_PORT` | SMTP server port |
| `SMTP_USER` | SMTP username |
| `SMTP_PASS` | SMTP password/app password |
| `FROM_EMAIL` | Sender email address |

## 🛠️ Development

### Project Structure

``` arch
GrafanaPdfExporter_withoutAuth/
├── Backend/                 # Node.js API server
│   ├── src/
│   │   ├── controllers/     # Business logic
│   │   ├── routes/          # API routes
│   │   ├── utils/           # Utilities and helpers
│   │   └── config/          # Configuration
│   ├── prisma/              # Database schema and migrations
│   └── output/              # Generated PDF files
├── Frontend/                # React application
│   ├── src/
│   │   ├── components/      # React components
│   │   ├── hooks/           # Custom React hooks
│   │   └── lib/             # Utility functions
│   └── public/              # Static assets
└── docker-compose.prod.yml  # Production Docker setup
```

### Development Commands

```bash
# Backend
cd Backend
npm run dev              # Start development server
npm run db:generate      # Generate Prisma client
npm run db:migrate       # Run database migrations
npm run db:studio        # Open Prisma Studio

# Frontend
cd Frontend
npm run dev              # Start development server
npm run build            # Build for production
npm run lint             # Run ESLint
```

### Testing

```bash
# Test cron system
cd Backend
node test-cron.js

# Test URL building
node test-url-building.js

# Test email configuration
npm run test:email
```

## 🔒 Security Considerations

### Authentication

- Currently operates without authentication (as per project name)
- Grafana credentials stored in environment variables
- SMTP credentials encrypted in transit

### Data Protection

- Sensitive data not logged to database
- File system permissions properly configured
- Input validation on all endpoints

### Network Security

- **Nginx reverse proxy** (recommended) eliminates CORS issues
- CORS properly configured for direct access scenarios
- Security headers with Helmet.js
- Rate limiting capabilities
- Backend and frontend isolated in Docker network

## 📊 Monitoring and Logging

### Log Levels

- **INFO**: Normal operations
- **WARNING**: Non-critical issues
- **ERROR**: Critical issues requiring attention

### Health Checks

- **System Health**: `/health`
- **Cron Health**: `/cron/health`
- **Database Health**: Built into API responses

### Metrics

- Job success/failure rates
- Execution times
- Resource usage
- Error patterns

## 🚨 Troubleshooting

### Common Issues

#### PDF Generation Fails

1. Check Grafana credentials
2. Verify dashboard accessibility
3. Check network connectivity
4. Review browser timeout settings

#### Email Delivery Issues

1. Verify SMTP configuration
2. Check firewall settings
3. Use app passwords for Gmail
4. Review email provider limits

#### SFTP Upload Fails

1. Verify SFTP credentials
2. Check network connectivity
3. Verify directory permissions
4. Check file size limits

#### Cron Jobs Not Running

1. Check cron expression validity
2. Verify timezone settings
3. Check job active status
4. Review system logs

### Debug Mode

Enable debug logging:

```env
DEBUG_MODE=true
```

### Log Locations

- **Application Logs**: Database `JobLog` table
- **Docker Logs**: `docker-compose logs backend`
- **System Logs**: Standard Node.js logging

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🆘 Support

For support and questions:

1. Check the documentation in the `Backend/` directory
2. Review the troubleshooting section
3. Check the logs for error details
4. Open an issue on the repository

## 📈 Roadmap

### Planned Features

- **🔐 Authentication System**: User management and role-based access
- **📊 Advanced Analytics**: Detailed reporting and metrics
- **🔄 Webhook Support**: Real-time notifications
- **📱 Mobile App**: Native mobile application
- **🌐 Multi-tenancy**: Support for multiple organizations
- **🔒 Encryption**: End-to-end encryption for sensitive data
- **📋 Templates**: Customizable email and PDF templates
- **🔄 API Versioning**: Proper API versioning strategy

### Technical Improvements

- **⚡ Performance**: Optimize PDF generation speed
- **🛡️ Security**: Enhanced security measures
- **📊 Monitoring**: Advanced monitoring and alerting
- **🔧 Configuration**: Web-based configuration management
- **📝 Documentation**: Enhanced API documentation with Swagger

---

**Built with ❤️ for the Grafana community**.
