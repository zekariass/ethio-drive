package com.habeshadrive.theorytest.module.sync.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.habeshadrive.theorytest.module.license.dto.LeaseResponse;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

/**
 * accepted = stored (or already seen); rejected = permanently invalid, drop from the outbox;
 * failed = temporary server error, keep and retry later. lease is null when the device is revoked.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
@JsonInclude(JsonInclude.Include.NON_NULL)
public class SyncPushResponse {
    @Builder.Default
    private List<String> accepted = new ArrayList<>();
    @Builder.Default
    private List<Rejection> rejected = new ArrayList<>();
    @Builder.Default
    private List<Rejection> failed = new ArrayList<>();
    private Instant serverTime;
    private LeaseResponse lease;
    /** true when this device has been revoked (lease is then omitted). */
    private Boolean deviceRevoked;

    public record Rejection(String id, String reason) { }
}
