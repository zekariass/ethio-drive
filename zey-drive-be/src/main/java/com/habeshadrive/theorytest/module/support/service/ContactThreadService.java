package com.habeshadrive.theorytest.module.support.service;

import com.habeshadrive.theorytest.common.dto.PageResponse;
import com.habeshadrive.theorytest.common.exception.BadRequestException;
import com.habeshadrive.theorytest.common.exception.ResourceNotFoundException;
import com.habeshadrive.theorytest.common.service.EmailService;
import com.habeshadrive.theorytest.module.support.domain.*;
import com.habeshadrive.theorytest.module.support.dto.request.CreateContactThreadRequest;
import com.habeshadrive.theorytest.module.support.dto.request.CreateGuestContactThreadRequest;
import com.habeshadrive.theorytest.module.support.dto.request.ReplyContactThreadRequest;
import com.habeshadrive.theorytest.module.support.dto.request.ReplyGuestContactThreadRequest;
import com.habeshadrive.theorytest.module.support.dto.response.ContactMessageResponse;
import com.habeshadrive.theorytest.module.support.dto.response.ContactThreadResponse;
import com.habeshadrive.theorytest.module.support.repository.ContactMessageRepository;
import com.habeshadrive.theorytest.module.support.repository.ContactThreadRepository;
import com.habeshadrive.theorytest.config.ZeptoMailProperties;
import com.habeshadrive.theorytest.module.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ContactThreadService {

    private final ContactThreadRepository contactThreadRepository;
    private final ContactMessageRepository contactMessageRepository;
    private final UserRepository userRepository;
    private final EmailService emailService;
    private final ZeptoMailProperties zeptoMailProperties;

    @Transactional
    public ContactThreadResponse createThread(UUID userId, CreateContactThreadRequest request) {
        ContactThread thread = ContactThread.builder()
                .userId(userId)
                .subject(request.getSubject())
                .status(ContactMessageStatus.NEW)
                .build();

        thread = contactThreadRepository.save(thread);

        // Generate reference after save to use the ID
        thread.setReference(String.format("%08d", thread.getId() + 10000000));
        thread = contactThreadRepository.save(thread);

        ContactMessage message = ContactMessage.builder()
                .thread(thread)
                .senderType(SenderType.USER)
                .senderId(userId)
                .message(request.getMessage())
                .build();

        contactMessageRepository.save(message);

        log.info("User {} created contact thread {} with reference {}", userId, thread.getId(), thread.getReference());

        sendConfirmationEmailForUser(userId, thread, message);
        sendSupportNotificationForUser(userId, thread, message);

        return toResponse(thread);
    }

    @Transactional
    public ContactThreadResponse createGuestThread(CreateGuestContactThreadRequest request) {
        ContactThread thread = ContactThread.builder()
                .guestEmail(request.getGuestEmail())
                .guestName(request.getGuestName())
                .subject(request.getSubject())
                .status(ContactMessageStatus.NEW)
                .build();

        thread = contactThreadRepository.save(thread);

        // Generate reference after save to use the ID
        thread.setReference(String.format("%08d", thread.getId() + 10000000));
        thread = contactThreadRepository.save(thread);

        ContactMessage message = ContactMessage.builder()
                .thread(thread)
                .senderType(SenderType.GUEST)
                .senderId(null)
                .message(request.getMessage())
                .build();

        contactMessageRepository.save(message);

        log.info("Guest {} created contact thread {} with reference {}", request.getGuestEmail(), thread.getId(), thread.getReference());

        sendConfirmationEmailForGuest(request.getGuestEmail(), request.getGuestName(), thread, message);
        sendSupportNotificationForGuest(request.getGuestEmail(), request.getGuestName(), thread, message);

        return toResponse(thread);
    }

    public ContactThreadResponse getThreadById(UUID userId, Long id) {
        ContactThread thread = contactThreadRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("ContactThread", "id", id));
        return toResponse(thread);
    }

    public ContactThreadResponse getGuestThreadByReference(String reference, String guestEmail) {
        ContactThread thread = contactThreadRepository.findByReferenceAndGuestEmail(reference, guestEmail)
                .orElseThrow(() -> new ResourceNotFoundException("ContactThread", "reference", reference));
        return toResponse(thread);
    }

    public PageResponse<ContactThreadResponse> getAllThreads(UUID userId, int page, int size) {
        Pageable pageable = PageRequest.of(page, size);
        Page<ContactThread> threadPage = contactThreadRepository.findByUserIdOrderByCreatedAtDesc(userId, pageable);
        
        return PageResponse.<ContactThreadResponse>builder()
                .content(threadPage.getContent().stream().map(this::toResponse).toList())
                .page(PageResponse.PageInfo.builder()
                        .number(threadPage.getNumber())
                        .size(threadPage.getSize())
                        .totalElements(threadPage.getTotalElements())
                        .totalPages(threadPage.getTotalPages())
                        .build())
                .build();
    }

    public PageResponse<ContactThreadResponse> getThreadsByStatus(UUID userId, ContactMessageStatus status, int page, int size) {
        Pageable pageable = PageRequest.of(page, size);
        Page<ContactThread> threadPage = contactThreadRepository.findByUserIdAndStatusOrderByCreatedAtDesc(userId, status, pageable);
        
        return PageResponse.<ContactThreadResponse>builder()
                .content(threadPage.getContent().stream().map(this::toResponse).toList())
                .page(PageResponse.PageInfo.builder()
                        .number(threadPage.getNumber())
                        .size(threadPage.getSize())
                        .totalElements(threadPage.getTotalElements())
                        .totalPages(threadPage.getTotalPages())
                        .build())
                .build();
    }

    public PageResponse<ContactThreadResponse> getAllGuestThreads(String guestEmail, int page, int size) {
        Pageable pageable = PageRequest.of(page, size);
        Page<ContactThread> threadPage = contactThreadRepository.findByGuestEmailOrderByCreatedAtDesc(guestEmail, pageable);
        
        return PageResponse.<ContactThreadResponse>builder()
                .content(threadPage.getContent().stream().map(this::toResponse).toList())
                .page(PageResponse.PageInfo.builder()
                        .number(threadPage.getNumber())
                        .size(threadPage.getSize())
                        .totalElements(threadPage.getTotalElements())
                        .totalPages(threadPage.getTotalPages())
                        .build())
                .build();
    }

    public PageResponse<ContactThreadResponse> getGuestThreadsByStatus(String guestEmail, ContactMessageStatus status, int page, int size) {
        Pageable pageable = PageRequest.of(page, size);
        Page<ContactThread> threadPage = contactThreadRepository.findByGuestEmailAndStatusOrderByCreatedAtDesc(guestEmail, status, pageable);
        
        return PageResponse.<ContactThreadResponse>builder()
                .content(threadPage.getContent().stream().map(this::toResponse).toList())
                .page(PageResponse.PageInfo.builder()
                        .number(threadPage.getNumber())
                        .size(threadPage.getSize())
                        .totalElements(threadPage.getTotalElements())
                        .totalPages(threadPage.getTotalPages())
                        .build())
                .build();
    }

    @Transactional
    public ContactThreadResponse replyToThread(UUID userId, Long id, ReplyContactThreadRequest request) {
        ContactThread thread = contactThreadRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new ResourceNotFoundException("ContactThread", "id", id));

        if (thread.getStatus() == ContactMessageStatus.CLOSED) {
            throw new BadRequestException("Cannot reply to a closed thread");
        }

        ContactMessage message = ContactMessage.builder()
                .thread(thread)
                .senderType(SenderType.USER)
                .senderId(userId)
                .message(request.getMessage())
                .build();

        contactMessageRepository.save(message);

        // Back to the top of the admin inbox: the learner is waiting for an answer again.
        thread.setStatus(ContactMessageStatus.NEW);
        contactThreadRepository.save(thread);

        log.info("User {} replied to contact thread {}", userId, id);

        return toResponse(thread);
    }

    @Transactional
    public ContactThreadResponse replyToGuestThread(String reference, ReplyGuestContactThreadRequest request) {
        ContactThread thread = contactThreadRepository.findByReferenceAndGuestEmail(reference, request.getGuestEmail())
                .orElseThrow(() -> new ResourceNotFoundException("ContactThread", "reference", reference));

        if (thread.getStatus() == ContactMessageStatus.CLOSED) {
            throw new BadRequestException("Cannot reply to a closed thread");
        }

        ContactMessage message = ContactMessage.builder()
                .thread(thread)
                .senderType(SenderType.GUEST)
                .senderId(null)
                .message(request.getMessage())
                .build();

        contactMessageRepository.save(message);

        thread.setStatus(ContactMessageStatus.NEW);
        contactThreadRepository.save(thread);

        log.info("Guest {} replied to contact thread {}", request.getGuestEmail(), reference);

        return toResponse(thread);
    }

    private void sendConfirmationEmailForUser(UUID userId, ContactThread thread, ContactMessage message) {
        try {
            var user = userRepository.findByIdAndDeletedAtIsNull(userId).orElse(null);
            if (user == null || user.getEmail() == null) {
                log.warn("Cannot send confirmation email - user {} not found or has no email", userId);
                return;
            }

            Map<String, Object> variables = new HashMap<>();
            variables.put("reference", thread.getReference());
            variables.put("subject", thread.getSubject());
            variables.put("message", message.getMessage());
            variables.put("userName", user.getFullName());

            emailService.sendTemplateEmail(
                    user.getEmail(),
                    "Contact Message Received - Ref: " + thread.getReference(),
                    "contact-confirmation",
                    variables
            );

            log.info("Sent confirmation email for contact thread {} to user {}", thread.getId(), userId);
        } catch (Exception e) {
            log.error("Failed to send confirmation email for contact thread {}", thread.getId(), e);
        }
    }

    private void sendConfirmationEmailForGuest(String guestEmail, String guestName, ContactThread thread, ContactMessage message) {
        try {
            if (guestEmail == null || guestEmail.isBlank()) {
                log.warn("Cannot send confirmation email - guest email not provided for thread {}", thread.getId());
                return;
            }

            Map<String, Object> variables = new HashMap<>();
            variables.put("reference", thread.getReference());
            variables.put("subject", thread.getSubject());
            variables.put("message", message.getMessage());
            variables.put("userName", guestName);

            emailService.sendTemplateEmail(
                    guestEmail,
                    "Contact Message Received - Ref: " + thread.getReference(),
                    "contact-confirmation",
                    variables
            );

            log.info("Sent confirmation email for contact thread {} to guest {}", thread.getId(), guestEmail);
        } catch (Exception e) {
            log.error("Failed to send confirmation email for contact thread {}", thread.getId(), e);
        }
    }

    public void sendAdminReplyEmail(UUID userId, ContactThread thread, String adminMessage) {
        try {
            var user = userRepository.findByIdAndDeletedAtIsNull(userId).orElse(null);
            if (user == null || user.getEmail() == null) {
                log.info("Admin reply not emailed - user {} has no email; they read it in the app", userId);
                return;
            }

            Map<String, Object> variables = new HashMap<>();
            variables.put("reference", thread.getReference());
            variables.put("subject", thread.getSubject());
            variables.put("adminMessage", adminMessage);

            emailService.sendTemplateEmail(
                    user.getEmail(),
                    "Response to Your Contact - Ref: " + thread.getReference(),
                    "contact-admin-reply",
                    variables
            );

            log.info("Sent admin reply email for contact thread {} to user {}", thread.getId(), userId);
        } catch (Exception e) {
            log.error("Failed to send admin reply email for contact thread {}", thread.getId(), e);
        }
    }

    public void sendAdminReplyEmailToGuest(String guestEmail, String guestName, ContactThread thread, String adminMessage) {
        try {
            Map<String, Object> variables = new HashMap<>();
            variables.put("reference", thread.getReference());
            variables.put("subject", thread.getSubject());
            variables.put("adminMessage", adminMessage);
            variables.put("userName", guestName);

            emailService.sendTemplateEmail(
                    guestEmail,
                    "Response to Your Contact - Ref: " + thread.getReference(),
                    "contact-admin-reply",
                    variables
            );

            log.info("Sent admin reply email for contact thread {} to guest {}", thread.getId(), guestEmail);
        } catch (Exception e) {
            log.error("Failed to send admin reply email for contact thread {}", thread.getId(), e);
        }
    }

    private void sendSupportNotificationForUser(UUID userId, ContactThread thread, ContactMessage message) {
        try {
            String supportEmail = zeptoMailProperties.getSupportToEmail();
            if (supportEmail == null || supportEmail.isBlank()) {
                log.warn("Cannot send support notification - support email not configured");
                return;
            }

            var user = userRepository.findByIdAndDeletedAtIsNull(userId).orElse(null);
            String userEmail = (user != null) ? user.getEmail() : null;
            String userName = (user != null) ? user.getFullName() : null;

            Map<String, Object> variables = new HashMap<>();
            variables.put("reference", thread.getReference());
            variables.put("subject", thread.getSubject());
            variables.put("message", message.getMessage());
            variables.put("senderType", "Registered User");
            variables.put("userName", userName);
            variables.put("userEmail", userEmail != null ? userEmail : "N/A");

            emailService.sendTemplateEmail(
                    supportEmail,
                    "New Contact Message - Ref: " + thread.getReference(),
                    "contact-support-notification",
                    variables,
                    userEmail
            );

            log.info("Sent support notification for contact thread {} from user {}", thread.getId(), userId);
        } catch (Exception e) {
            log.error("Failed to send support notification for contact thread {}", thread.getId(), e);
        }
    }

    private void sendSupportNotificationForGuest(String guestEmail, String guestName, ContactThread thread, ContactMessage message) {
        try {
            String supportEmail = zeptoMailProperties.getSupportToEmail();
            if (supportEmail == null || supportEmail.isBlank()) {
                log.warn("Cannot send support notification - support email not configured");
                return;
            }

            Map<String, Object> variables = new HashMap<>();
            variables.put("reference", thread.getReference());
            variables.put("subject", thread.getSubject());
            variables.put("message", message.getMessage());
            variables.put("senderType", "Guest");
            variables.put("userName", guestName);
            variables.put("userEmail", guestEmail != null ? guestEmail : "N/A");

            emailService.sendTemplateEmail(
                    supportEmail,
                    "New Contact Message - Ref: " + thread.getReference(),
                    "contact-support-notification",
                    variables,
                    guestEmail
            );

            log.info("Sent support notification for contact thread {} from guest {}", thread.getId(), guestEmail);
        } catch (Exception e) {
            log.error("Failed to send support notification for contact thread {}", thread.getId(), e);
        }
    }

    private ContactThreadResponse toResponse(ContactThread thread) {
        List<ContactMessage> messages = contactMessageRepository.findByThreadIdOrderByCreatedAtAsc(thread.getId());
        
        return ContactThreadResponse.builder()
                .id(thread.getId())
                .userId(thread.getUserId())
                .guestEmail(thread.getGuestEmail())
                .guestName(thread.getGuestName())
                .reference(thread.getReference())
                .status(thread.getStatus())
                .subject(thread.getSubject())
                .messages(messages.stream().map(this::toMessageResponse).collect(Collectors.toList()))
                .createdAt(thread.getCreatedAt())
                .updatedAt(thread.getUpdatedAt())
                .build();
    }

    private ContactMessageResponse toMessageResponse(ContactMessage message) {
        return ContactMessageResponse.builder()
                .id(message.getId())
                .threadId(message.getThread().getId())
                .senderType(message.getSenderType())
                .senderId(message.getSenderId())
                .message(message.getMessage())
                .createdAt(message.getCreatedAt())
                .build();
    }
}
