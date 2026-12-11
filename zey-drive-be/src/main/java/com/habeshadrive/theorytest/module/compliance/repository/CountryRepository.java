package com.habeshadrive.theorytest.module.compliance.repository;

import com.habeshadrive.theorytest.module.compliance.domain.Country;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface CountryRepository extends JpaRepository<Country, Long> {
    List<Country> findByActiveTrue();
    Optional<Country> findByCountryCode(String countryCode);
}
