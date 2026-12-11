# Docker Setup Guide - Theory Test Platform

## 🐳 Quick Start with Docker

This guide will help you set up the entire development environment using Docker.

## Prerequisites

- Docker Desktop installed
- Docker Compose installed (comes with Docker Desktop)

## What's Included

The `docker-compose.yml` file sets up:

1. **PostgreSQL 15** - Database server
   - Port: 5432
   - Database: `theorytest`
   - User: `theorytest_user`
   - Password: `theorytest123`

2. **pgAdmin 4** - Database management UI
   - Port: 5050
   - URL: http://localhost:5050
   - Email: `admin@theorytest.com`
   - Password: `admin123`

## Step-by-Step Setup

### 1. Start Docker Containers

```bash
# Start all services
docker-compose up -d

# Check if containers are running
docker-compose ps
```

Expected output:
```
NAME                    STATUS              PORTS
theorytest-postgres     Up                  0.0.0.0:5432->5432/tcp
theorytest-pgadmin      Up                  0.0.0.0:5050->80/tcp
```

### 2. Verify PostgreSQL is Running

```bash
# Check PostgreSQL logs
docker-compose logs postgres

# Connect to PostgreSQL
docker exec -it theorytest-postgres psql -U theorytest_user -d theorytest
```

You should see:
```
psql (15.x)
Type "help" for help.

theorytest=#
```

Type `\q` to exit.

### 3. Run Database Migrations

#### Option A: Using psql (Command Line)

```bash
# Copy migration files to container
docker cp src/main/resources/db/migration/V1__initial_schema.sql theorytest-postgres:/tmp/
docker cp src/main/resources/db/migration/V2__seed_sample_data.sql theorytest-postgres:/tmp/

# Execute migrations
docker exec -it theorytest-postgres psql -U theorytest_user -d theorytest -f /tmp/V1__initial_schema.sql
docker exec -it theorytest-postgres psql -U theorytest_user -d theorytest -f /tmp/V2__seed_sample_data.sql
```

#### Option B: Using pgAdmin (GUI)

1. Open browser: http://localhost:5050
2. Login with:
   - Email: `admin@theorytest.com`
   - Password: `admin123`

3. Add New Server:
   - **General Tab**:
     - Name: `Theory Test DB`
   
   - **Connection Tab**:
     - Host: `postgres` (container name)
     - Port: `5432`
     - Database: `theorytest`
     - Username: `theorytest_user`
     - Password: `theorytest123`

4. Right-click on `theorytest` database → Query Tool

5. Open and execute:
   - `V1__initial_schema.sql`
   - `V2__seed_sample_data.sql`

### 4. Verify Database Setup

```bash
# Connect to database
docker exec -it theorytest-postgres psql -U theorytest_user -d theorytest

# List all tables
\dt

# Check sample data
SELECT * FROM countries;
SELECT * FROM jurisdictions;
SELECT * FROM users;

# Exit
\q
```

You should see 23 tables and sample data.

### 5. Update Application Configuration

The default `application.yml` should already be configured for Docker:

```yaml
spring:
  datasource:
    url: jdbc:postgresql://localhost:5432/theorytest
    username: theorytest_user
    password: theorytest123
```

If you're running the Spring Boot app in Docker too, change `localhost` to `postgres`.

### 6. Run the Spring Boot Application

```bash
# Build the application
./mvnw clean install

# Run the application
./mvnw spring-boot:run
```

The application will start on http://localhost:8080

### 7. Access Swagger UI

Open browser: http://localhost:8080/swagger-ui.html

## 🔧 Docker Commands Reference

### Container Management

```bash
# Start containers
docker-compose up -d

# Stop containers
docker-compose down

# Stop and remove volumes (WARNING: deletes all data)
docker-compose down -v

# Restart containers
docker-compose restart

# View logs
docker-compose logs -f

# View logs for specific service
docker-compose logs -f postgres
docker-compose logs -f pgadmin
```

### Database Operations

```bash
# Connect to PostgreSQL
docker exec -it theorytest-postgres psql -U theorytest_user -d theorytest

# Backup database
docker exec theorytest-postgres pg_dump -U theorytest_user theorytest > backup.sql

# Restore database
docker exec -i theorytest-postgres psql -U theorytest_user -d theorytest < backup.sql

# View PostgreSQL logs
docker-compose logs postgres

# Check PostgreSQL status
docker exec theorytest-postgres pg_isready -U theorytest_user
```

### Data Persistence

Data is persisted in a Docker volume named `postgres_data`. This means your data survives container restarts.

```bash
# List volumes
docker volume ls

# Inspect volume
docker volume inspect theorytest_postgres_data

# Remove volume (WARNING: deletes all data)
docker volume rm theorytest_postgres_data
```

## 🐛 Troubleshooting

### Port Already in Use

If port 5432 or 5050 is already in use:

1. **Option A**: Stop the conflicting service
   ```bash
   # On Windows
   netstat -ano | findstr :5432
   taskkill /PID <PID> /F
   ```

2. **Option B**: Change ports in `docker-compose.yml`
   ```yaml
   postgres:
     ports:
       - "5433:5432"  # Use 5433 instead
   
   pgadmin:
     ports:
       - "5051:80"    # Use 5051 instead
   ```

### Container Won't Start

```bash
# Check logs
docker-compose logs

# Remove and recreate
docker-compose down
docker-compose up -d
```

### Can't Connect to Database

1. Check if container is running:
   ```bash
   docker-compose ps
   ```

2. Check PostgreSQL logs:
   ```bash
   docker-compose logs postgres
   ```

3. Test connection:
   ```bash
   docker exec theorytest-postgres pg_isready -U theorytest_user
   ```

### Reset Everything

```bash
# Stop and remove everything
docker-compose down -v

# Remove images
docker-compose down --rmi all

# Start fresh
docker-compose up -d
```

## 🔐 Security Notes

### For Development

The default credentials are fine for local development:
- Database password: `theorytest123`
- pgAdmin password: `admin123`

### For Production

**IMPORTANT**: Change all passwords before deploying to production!

1. Update `docker-compose.yml`:
   ```yaml
   environment:
     POSTGRES_PASSWORD: <strong-password>
   ```

2. Update `application.yml`:
   ```yaml
   spring:
     datasource:
       password: <strong-password>
   ```

3. Use environment variables:
   ```bash
   export DB_PASSWORD=<strong-password>
   ```

## 📊 Database Access Methods

### 1. pgAdmin (Recommended for GUI)
- URL: http://localhost:5050
- Best for: Visual database management, running queries, viewing data

### 2. psql (Command Line)
```bash
docker exec -it theorytest-postgres psql -U theorytest_user -d theorytest
```
- Best for: Quick queries, scripting, automation

### 3. DBeaver / DataGrip
- Host: `localhost`
- Port: `5432`
- Database: `theorytest`
- User: `theorytest_user`
- Password: `theorytest123`
- Best for: Advanced database operations, ERD diagrams

### 4. Application Connection
The Spring Boot application connects automatically using `application.yml` configuration.

## 🎯 Next Steps

1. ✅ Start Docker containers
2. ✅ Run database migrations
3. ✅ Verify data in pgAdmin
4. ✅ Run Spring Boot application
5. ✅ Test API at http://localhost:8080/swagger-ui.html

## 📚 Additional Resources

- [Docker Documentation](https://docs.docker.com/)
- [PostgreSQL Documentation](https://www.postgresql.org/docs/)
- [pgAdmin Documentation](https://www.pgadmin.org/docs/)

---

**You're all set! Your development environment is ready.** 🚀
