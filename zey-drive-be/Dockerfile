# Zey Drive backend image (Spring Boot 3, Java 21).
# Build context: zey-drive-be/. Built by deploy/docker-compose.yml.

# ---- build ----
FROM eclipse-temurin:21-jdk AS build
WORKDIR /src
COPY .mvn .mvn
COPY mvnw pom.xml ./
RUN chmod +x mvnw && ./mvnw -q -B dependency:go-offline
COPY src src
# Keep the Maven JVM small so the build fits on a 4 GB server next to the running stack.
ENV MAVEN_OPTS="-Xmx1g"
RUN ./mvnw -q -B -DskipTests package && cp target/theorytest-*.jar /app.jar

# ---- run ----
FROM eclipse-temurin:21-jre
RUN apt-get update && apt-get install -y --no-install-recommends curl \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --system --uid 10001 --home /app zeydrive \
    && mkdir -p /app/storage && chown -R zeydrive /app
WORKDIR /app
COPY --from=build /app.jar /app/app.jar
USER zeydrive
ENV JAVA_OPTS="-Xms256m -Xmx768m -XX:+ExitOnOutOfMemoryError" \
    STORAGE_LOCAL_DIR=/app/storage \
    TZ=UTC
EXPOSE 8085
ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar /app/app.jar \"$@\"", "--"]
