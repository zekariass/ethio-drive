package com.habeshadrive.theorytest.module.support.dto.response;

import com.habeshadrive.theorytest.module.support.domain.ContactMessageStatus;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ContactThreadResponse {
    private Long id;
    private UUID userId;
    private String guestEmail;
    private String guestName;
    private String reference;
    private ContactMessageStatus status;
    private String subject;
    private List<ContactMessageResponse> messages;
    private Instant createdAt;
    private Instant updatedAt;
}
