package com.habeshadrive.theorytest.module.support.dto.response;

import com.habeshadrive.theorytest.module.support.domain.SenderType;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ContactMessageResponse {
    private Long id;
    private Long threadId;
    private SenderType senderType;
    private UUID senderId;
    private String message;
    private Instant createdAt;
}
