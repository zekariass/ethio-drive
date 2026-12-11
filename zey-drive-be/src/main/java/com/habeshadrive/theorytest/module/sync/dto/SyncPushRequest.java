package com.habeshadrive.theorytest.module.sync.dto;

import com.fasterxml.jackson.databind.JsonNode;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

/** POST /api/v1/sync/push (CONTRACT §7). */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SyncPushRequest {
    private String deviceId;
    /** Optional, informational. */
    private String lastPulledAt;
    private List<Event> events;

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class Event {
        /** Client event UUID; the idempotency key. */
        private String id;
        private String type;
        /** ISO-8601 instant, device clock. */
        private String occurredAt;
        private JsonNode payload;
    }
}
