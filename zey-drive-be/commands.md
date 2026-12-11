## Maven Commands

```bash
# Clean and Install
mvn clean install

# Run Application
mvn spring-boot:run

# Run with Profile
mvn spring-boot:run -Dspring-boot.run.profiles=dev

# Run Tests
mvn test

# Run Integration Tests
mvn verify

# Generate Code Coverage Report
mvn clean test jacoco:report

# Run Flyway Migrations
mvn flyway:migrate

# Package JAR
mvn package

# Skip Tests
mvn package -DskipTests

# Build Docker Image (with Spring Boot)
mvn spring-boot:build-image
```