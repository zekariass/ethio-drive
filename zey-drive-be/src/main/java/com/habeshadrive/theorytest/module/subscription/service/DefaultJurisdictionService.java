package com.habeshadrive.theorytest.module.subscription.service;

import com.habeshadrive.theorytest.common.exception.ResourceNotFoundException;
import com.habeshadrive.theorytest.module.compliance.domain.Jurisdiction;
import com.habeshadrive.theorytest.module.compliance.repository.JurisdictionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Zey Drive runs a single jurisdiction (Ethiopia). Billing, entitlement and lease code resolve it here
 * instead of asking every client for a jurisdiction id. {@code APP_DEFAULT_JURISDICTION} overrides the code.
 */
@Service
@RequiredArgsConstructor
public class DefaultJurisdictionService {

    private final JurisdictionRepository jurisdictionRepository;

    @Value("${app.default-jurisdiction:ET}")
    private String defaultCode;

    private volatile Long cachedId;

    @Transactional(readOnly = true)
    public Long defaultJurisdictionId() {
        Long id = cachedId;
        if (id != null) return id;
        Jurisdiction j = jurisdictionRepository.findByCodeAndDeletedAtIsNull(defaultCode)
                .or(() -> jurisdictionRepository.findAll().stream()
                        .filter(x -> x.getDeletedAt() == null)
                        .min(java.util.Comparator.comparing(Jurisdiction::getId)))
                .orElseThrow(() -> new ResourceNotFoundException("Jurisdiction", "code", defaultCode));
        cachedId = j.getId();
        return cachedId;
    }
}
