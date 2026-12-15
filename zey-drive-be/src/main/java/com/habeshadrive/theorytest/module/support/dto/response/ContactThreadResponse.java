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
    /** Who wrote it; filled in the admin views only. Email is null for phone-only learners: they read replies in the app. */
    private String userName;
    private String userEmail;
    private String userPhone;
    private String guestEmail;
    private String guestName;
    private String reference;
    private ContactMessageStatus status;
    private String subject;
    private List<ContactMessageResponse> messages;
    private Instant createdAt;
    private Instant updatedAt;
}
