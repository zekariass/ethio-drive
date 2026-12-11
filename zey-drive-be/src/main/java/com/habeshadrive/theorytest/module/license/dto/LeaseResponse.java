package com.habeshadrive.theorytest.module.license.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;

/** {token, keyId, serverTime} (CONTRACT §6) plus convenience copies of two payload claims. */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@JsonInclude(JsonInclude.Include.NON_NULL)
public class LeaseResponse {
    private String token;
    private String keyId;
    private Instant serverTime;
    /** Same as the payload's lease_until (ISO here, epoch seconds in the token). Informational only. */
    private Instant leaseUntil;
    /** Same as the payload's premium. Informational only: clients must trust the verified token. */
    private Boolean premium;
}
