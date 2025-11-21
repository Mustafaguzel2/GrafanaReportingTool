#!/bin/bash

# Docker management script for Grafana PDF Exporter

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Function to check if Docker is running
check_docker() {
    if ! docker info > /dev/null 2>&1; then
        print_error "Docker is not running. Please start Docker and try again."
        exit 1
    fi
}

# Function to check if .env file exists
check_env() {
    if [ ! -f .env ]; then
        print_warning ".env file not found. Creating from example..."
        if [ -f env.production ]; then
            cp env.production .env
            print_success ".env file created from env.production"
            print_warning "Please edit .env file with your configuration before running the application."
        else
            print_error "env.production file not found. Please create a .env file manually."
            exit 1
        fi
    fi
}

# Function to build and start services
start_services() {
    print_status "Starting application..."
    check_docker
    check_env
    
    # Load production environment variables
    if [ -f .env ]; then
        export $(cat .env | grep -v '^#' | xargs)
    fi
    
    docker-compose -f docker-compose.prod.yml build
    docker-compose -f docker-compose.prod.yml up -d
    
    print_success "Application started!"
    
    # Check if NGINX_PORT is set, otherwise default to 5173
    NGINX_PORT=${NGINX_PORT:-5173}
    
    if docker ps | grep -q "grafana-pdf-exporter-nginx"; then
        print_status "✅ Nginx reverse proxy enabled"
        print_status "🌐 Application: http://localhost:${NGINX_PORT}"
        print_status "📡 API: http://localhost:${NGINX_PORT}/api"
        print_status "🏥 Health: http://localhost:${NGINX_PORT}/health"
        print_status ""
        print_status "📌 Note: Only port ${NGINX_PORT} is exposed externally"
        print_status "📌 Backend (3001) and Frontend (8080) are internal only"
    else
        print_warning "⚠️  Running without Nginx (not recommended for production)"
        print_status "Frontend: http://localhost:5173"
        print_status "Backend API: http://localhost:3001"
    fi
    
    print_status ""
    print_status "View logs: docker-compose -f docker-compose.prod.yml logs -f"
}

# Function to stop services
stop_services() {
    print_status "Stopping services..."
    docker-compose -f docker-compose.prod.yml down
    print_success "Services stopped!"
}

# Function to view logs
view_logs() {
    docker-compose -f docker-compose.prod.yml logs -f
}

# Function to clean up
cleanup() {
    print_warning "This will remove all containers, images, and volumes. Are you sure? (y/N)"
    read -r response
    if [[ "$response" =~ ^([yY][eE][sS]|[yY])$ ]]; then
        print_status "Cleaning up..."
        docker-compose -f docker-compose.prod.yml down -v --rmi all
        docker system prune -a --volumes -f
        print_success "Cleanup completed!"
    else
        print_status "Cleanup cancelled."
    fi
}

# Function to run database migrations
run_migrations() {
    print_status "Running database migrations..."
    docker-compose -f docker-compose.prod.yml exec backend npm run db:migrate
    print_success "Migrations completed!"
}

# Function to show status
show_status() {
    print_status "Container status:"
    docker-compose -f docker-compose.prod.yml ps
}

# Function to show help
show_help() {
    echo "Docker management script for Grafana PDF Exporter"
    echo ""
    echo "Usage: $0 [COMMAND]"
    echo ""
    echo "Commands:"
    echo "  start          Start application"
    echo "  stop           Stop all services"
    echo "  logs           View logs"
    echo "  status         Show container status"
    echo "  migrate        Run database migrations"
    echo "  cleanup        Remove all containers, images, and volumes"
    echo "  help           Show this help message"
    echo ""
    echo "Examples:"
    echo "  $0 start       # Start application"
    echo "  $0 logs        # View logs"
    echo "  $0 cleanup     # Clean up everything"
}

# Main script logic
case "${1:-help}" in
    start)
        start_services
        ;;
    stop)
        stop_services
        ;;
    logs)
        view_logs
        ;;
    status)
        show_status
        ;;
    migrate)
        run_migrations
        ;;
    cleanup)
        cleanup
        ;;
    help|--help|-h)
        show_help
        ;;
    *)
        print_error "Unknown command: $1"
        echo ""
        show_help
        exit 1
        ;;
esac
