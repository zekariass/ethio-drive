package com.habeshadrive.theorytest.module.admin.service;

import com.habeshadrive.theorytest.common.dto.PageResponse;
import com.habeshadrive.theorytest.common.exception.BadRequestException;
import com.habeshadrive.theorytest.common.exception.ResourceNotFoundException;
import com.habeshadrive.theorytest.module.admin.dto.request.UpdateContactThreadStatusRequest;
import com.habeshadrive.theorytest.module.support.domain.*;
import com.habeshadrive.theorytest.module.support.dto.request.ReplyContactThreadRequest;
import com.habeshadrive.theorytest.module.support.dto.response.ContactMessageResponse;
import com.habeshadrive.theorytest.module.support.dto.response.ContactThreadResponse;
import com.habeshadrive.theorytest.module.support.repository.ContactMessageRepository;
import com.habeshadrive.theorytest.module.support.repository.ContactThreadRepository;
import com.habeshadrive.theorytest.module.support.service.ContactThreadService;
import com.habeshadrive.theorytest.module.user.domain.User;
import com.habeshadrive.theorytest.module.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AdminContactThreadService {

    private final ContactThreadRepository contactThreadRepository;
    private final ContactMessageRepository contactMessageRepository;
    private final ContactThreadService contactThreadService;
    private final UserRepository userRepository;

    public ContactThreadResponse getThreadById(Long id) {
        ContactThread thread = contactThreadRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("ContactThread", "id", id));
        return toResponse(thread);
    }

    public PageResponse<ContactThreadResponse> getAllThreads(int page, int size) {
        Pageable pageable = PageRequest.of(page, size);
        Page<ContactThread> threadPage = contactThreadRepository.findAllByOrderByCreatedAtDesc(pageable);
        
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

    public PageResponse<ContactThreadResponse> getThreadsByStatus(ContactMessageStatus status, int page, int size) {
        Pageable pageable = PageRequest.of(page, size);
        Page<ContactThread> threadPage = contactThreadRepository.findByStatusOrderByCreatedAtDesc(status, pageable);
        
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
    public ContactThreadResponse replyToThread(UUID adminId, Long id, ReplyContactThreadRequest request) {
        ContactThread thread = contactThreadRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("ContactThread", "id", id));

        if (thread.getStatus() == ContactMessageStatus.CLOSED) {
            throw new BadRequestException("Cannot reply to a closed thread");
        }

        ContactMessage message = ContactMessage.builder()
                .thread(thread)
                .senderType(SenderType.ADMIN)
                .senderId(adminId)
                .message(request.getMessage())
                .build();

        contactMessageRepository.save(message);

        thread.setStatus(ContactMessageStatus.REPLIED);
        contactThreadRepository.save(thread);

        log.info("Admin {} replied to contact thread {}", adminId, id);

        // Send email to user or guest
        if (thread.getUserId() != null) {
            contactThreadService.sendAdminReplyEmail(thread.getUserId(), thread, message.getMessage());
        } else if (thread.getGuestEmail() != null) {
            contactThreadService.sendAdminReplyEmailToGuest(thread.getGuestEmail(), thread.getGuestName(), thread, message.getMessage());
        }

        return toResponse(thread);
    }

    @Transactional
    public ContactThreadResponse updateStatus(Long id, UpdateContactThreadStatusRequest request) {
        ContactThread thread = contactThreadRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("ContactThread", "id", id));

        thread.setStatus(request.getStatus());
        thread = contactThreadRepository.save(thread);

        log.info("Updated contact thread {} status to {}", id, request.getStatus());

        return toResponse(thread);
    }

    private ContactThreadResponse toResponse(ContactThread thread) {
        List<ContactMessage> messages = contactMessageRepository.findByThreadIdOrderByCreatedAtAsc(thread.getId());
        
        // findById, not the "not deleted" variant: the message stays readable after an account is deleted.
        User user = thread.getUserId() == null ? null : userRepository.findById(thread.getUserId()).orElse(null);
        
        return ContactThreadResponse.builder()
                .id(thread.getId())
                .userId(thread.getUserId())
                .userName(user == null ? null : user.getFullName())
                .userEmail(user == null ? null : user.getEmail())
                .userPhone(user == null ? null : user.getPhoneNumber())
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
