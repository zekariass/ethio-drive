package com.habeshadrive.theorytest.module.user.dto.request;

import com.fasterxml.jackson.annotation.JsonProperty;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class GuestMigrateHistoryRequest {

    @NotNull(message = "old_user_id is required")
    @JsonProperty("old_user_id")
    private UUID oldUserId;
}
