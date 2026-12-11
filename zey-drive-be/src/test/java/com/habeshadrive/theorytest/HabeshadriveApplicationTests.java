package com.habeshadrive.theorytest;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.boot.test.context.SpringBootTest;

/**
 * Full context load: runs Flyway (V1 baseline + V2 seed) and Hibernate schema validation.
 * Needs a reachable PostgreSQL database, so it only runs when DB_URL is set in the real
 * environment (not only in .env), e.g.
 * DB_URL=jdbc:postgresql://localhost:5432/zeydrive_v2 DB_USERNAME=... DB_PASSWORD=... ./mvnw test
 */
@SpringBootTest
@EnabledIfEnvironmentVariable(named = "DB_URL", matches = ".+")
class HabeshadriveApplicationTests {

	@Test
	void contextLoads() {
	}

}
