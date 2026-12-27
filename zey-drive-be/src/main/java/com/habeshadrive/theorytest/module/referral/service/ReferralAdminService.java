package com.habeshadrive.theorytest.module.referral.service;

import com.habeshadrive.theorytest.common.exception.BadRequestException;
import com.habeshadrive.theorytest.common.exception.ConflictException;
import com.habeshadrive.theorytest.common.exception.ResourceNotFoundException;
import com.habeshadrive.theorytest.common.util.TransactionLocks;
import com.habeshadrive.theorytest.module.payment.domain.Payment;
import com.habeshadrive.theorytest.module.payment.repository.PaymentRepository;
import com.habeshadrive.theorytest.module.referral.domain.ReferralCommission;
import com.habeshadrive.theorytest.module.referral.domain.ReferralPartner;
import com.habeshadrive.theorytest.module.referral.dto.ReferralDtos.*;
import com.habeshadrive.theorytest.module.referral.repository.ReferralCommissionRepository;
import com.habeshadrive.theorytest.module.referral.repository.ReferralPartnerRepository;
import com.habeshadrive.theorytest.module.user.domain.User;
import com.habeshadrive.theorytest.module.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/** Back office (ADMIN): partners, their approval and rates, and paying out commissions. */
@Service
@RequiredArgsConstructor
public class ReferralAdminService {

    private static final Set<String> STATUSES = Set.of(ReferralPartner.PENDING, ReferralPartner.APPROVED,
            ReferralPartner.SUSPENDED, ReferralPartner.REJECTED);

    private final ReferralPartnerRepository partnerRepository;
    private final ReferralCommissionRepository commissionRepository;
    private final PaymentRepository paymentRepository;
    private final UserRepository userRepository;
    private final ReferralPartnerService partnerService;
    private final TransactionLocks transactionLocks;

    // ---------- partners ----------

    @Transactional(readOnly = true)
    public List<PartnerAdmin> listPartners(String status) {
        String s = status == null || status.isBlank() ? null : checkStatus(status);
        List<ReferralPartner> partners = s == null
                ? partnerRepository.findAllByOrderByCreatedAtDesc()
                : partnerRepository.findByStatusOrderByCreatedAtDesc(s);
        Map<Long, List<Object[]>> totals = commissionRepository.totals().stream()
                .collect(Collectors.groupingBy(r -> ((Number) r[0]).longValue()));
        Map<Long, Long> payments = new HashMap<>();
        for (Object[] r : paymentRepository.countByReferralPartner()) {
            payments.put(((Number) r[0]).longValue(), ((Number) r[1]).longValue());
        }
        Map<UUID, User> users = usersById(partners.stream().map(ReferralPartner::getUserId).toList());
        return partners.stream().map(p -> toAdmin(p, totals.getOrDefault(p.getId(), List.of()),
                payments.getOrDefault(p.getId(), 0L),
                p.getUserId() == null ? null : users.get(p.getUserId()))).toList();
    }

    @Transactional(readOnly = true)
    public PartnerAdmin getPartner(Long id) {
        ReferralPartner p = find(id);
        return toAdmin(p, commissionRepository.totalsFor(id), paymentRepository.countByReferralPartnerId(id),
                p.getUserId() == null ? null : userRepository.findById(p.getUserId()).orElse(null));
    }

    @Transactional
    public PartnerAdmin createPartner(UUID adminId, PartnerWrite w) {
        String status = w.getStatus() == null || w.getStatus().isBlank() ? ReferralPartner.PENDING : checkStatus(w.getStatus());
        if (!ReferralPartner.PENDING.equals(status) && !ReferralPartner.APPROVED.equals(status)) {
            throw new BadRequestException("A new partner is pending or approved");
        }
        String code = ReferralService.normaliseCode(w.getCode());
        ReferralPartner p = ReferralPartner.builder()
                .code(code != null ? partnerService.claimCode(code, null) : partnerService.generateCode(w.getDisplayName()))
                .displayName(w.getDisplayName().trim())
                .partnerType(ReferralPartnerService.partnerType(w.getPartnerType()))
                .status(status)
                .build();
        applyFields(p, w);
        if (w.getUserEmail() != null) p.setUserId(linkUser(w.getUserEmail(), null));
        if (p.isApproved()) {
            p.setApprovedAt(Instant.now());
            p.setApprovedBy(adminId);
        }
        p = partnerRepository.save(p);
        return getPartner(p.getId());
    }

    /** Contact, payout, note, rates and the linked account; the code only while no payment has used it. */
    @Transactional
    public PartnerAdmin updatePartner(Long id, PartnerWrite w) {
        transactionLocks.lock("referral-partner-row:" + id);
        ReferralPartner p = find(id);
        String code = ReferralService.normaliseCode(w.getCode());
        if (code != null && !code.equals(p.getCode())) {
            if (paymentRepository.countByReferralPartnerId(id) > 0) {
                throw new ConflictException("Payments already used the code " + p.getCode() + "; it cannot change");
            }
            p.setCode(partnerService.claimCode(code, id));
        }
        p.setDisplayName(w.getDisplayName().trim());
        if (w.getPartnerType() != null) p.setPartnerType(ReferralPartnerService.partnerType(w.getPartnerType()));
        applyFields(p, w);
        if (w.getUserEmail() != null) p.setUserId(linkUser(w.getUserEmail(), id));
        partnerRepository.save(p);
        return getPartner(id);
    }

    @Transactional
    public PartnerAdmin setStatus(UUID adminId, Long id, String rawStatus) {
        String status = checkStatus(rawStatus);
        transactionLocks.lock("referral-partner-row:" + id);
        ReferralPartner p = find(id);
        if (ReferralPartner.APPROVED.equals(status) && !p.isApproved()) {
            p.setApprovedAt(Instant.now());
            p.setApprovedBy(adminId);
        }
        p.setStatus(status);
        partnerRepository.save(p);
        return getPartner(id);
    }

    // ---------- commissions ----------

    @Transactional(readOnly = true)
    public List<CommissionAdmin> listCommissions(Long partnerId, String status) {
        String s = status == null || status.isBlank() ? null : checkCommissionStatus(status);
        List<ReferralCommission> rows;
        if (partnerId != null && s != null) rows = commissionRepository.findByPartnerIdAndStatusOrderByCreatedAtDesc(partnerId, s);
        else if (partnerId != null) rows = commissionRepository.findByPartnerIdOrderByCreatedAtDesc(partnerId);
        else if (s != null) rows = commissionRepository.findByStatusOrderByCreatedAtDesc(s);
        else rows = commissionRepository.findAllByOrderByCreatedAtDesc();
        return toCommissionViews(rows);
    }

    /** Records a payout (bank, Telebirr, ...) for owed commissions; all of them must still be owed. */
    @Transactional
    public List<CommissionAdmin> markPaid(UUID adminId, List<Long> ids, String payoutReference) {
        List<ReferralCommission> rows = lockAll(ids);
        List<Long> notOwed = rows.stream().filter(c -> !ReferralCommission.OWED.equals(c.getStatus()))
                .map(ReferralCommission::getId).toList();
        if (!notOwed.isEmpty()) throw new ConflictException("Not owed any more: " + notOwed);
        Instant now = Instant.now();
        for (ReferralCommission c : rows) {
            c.setStatus(ReferralCommission.PAID);
            c.setPayoutReference(payoutReference.trim());
            c.setPaidAt(now);
            c.setPaidBy(adminId);
        }
        commissionRepository.saveAll(rows);
        return toCommissionViews(rows);
    }

    /** Cancels an owed commission (e.g. a refund, or a self-referral found later). */
    @Transactional
    public CommissionAdmin cancel(Long id, String reason) {
        ReferralCommission c = lockAll(List.of(id)).get(0);
        if (!ReferralCommission.OWED.equals(c.getStatus())) {
            throw new ConflictException("Only an owed commission can be cancelled (this one is " + c.getStatus() + ")");
        }
        c.setStatus(ReferralCommission.CANCELLED);
        c.setCancelledAt(Instant.now());
        c.setCancelReason(reason.trim());
        commissionRepository.save(c);
        return toCommissionViews(List.of(c)).get(0);
    }

    // ---------- helpers ----------

    private List<ReferralCommission> lockAll(List<Long> ids) {
        Set<Long> wanted = new LinkedHashSet<>(ids);
        if (wanted.isEmpty() || wanted.contains(null)) throw new BadRequestException("No commissions given");
        List<ReferralCommission> rows = commissionRepository.lockByIdIn(wanted);
        if (rows.size() != wanted.size()) {
            Set<Long> found = rows.stream().map(ReferralCommission::getId).collect(Collectors.toSet());
            wanted.removeAll(found);
            throw new ResourceNotFoundException("Commission not found: " + wanted);
        }
        return rows;
    }

    private void applyFields(ReferralPartner p, PartnerWrite w) {
        if (w.getCommissionPercent() != null) p.setCommissionPercent(scale(w.getCommissionPercent()));
        if (w.getDiscountPercent() != null) p.setDiscountPercent(scale(w.getDiscountPercent()));
        p.setPhone(ReferralPartnerService.trim(w.getPhone()));
        p.setEmail(ReferralPartnerService.trim(w.getEmail()));
        p.setSocialLink(ReferralPartnerService.trim(w.getSocialLink()));
        p.setPayoutDetails(ReferralPartnerService.trim(w.getPayoutDetails()));
        p.setAdminNote(ReferralPartnerService.trim(w.getAdminNote()));
    }

    private static BigDecimal scale(BigDecimal v) {
        return v.setScale(2, java.math.RoundingMode.HALF_UP);
    }

    /** The account for {@code email}, or null to unlink when blank. An account is one partner at most. */
    private UUID linkUser(String email, Long partnerId) {
        String e = ReferralPartnerService.trim(email);
        if (e == null) return null;
        User u = userRepository.findActiveByEmailIgnoreCase(e)
                .orElseThrow(() -> new BadRequestException("No account with the email " + e));
        partnerRepository.findByUserId(u.getId()).ifPresent(other -> {
            if (!other.getId().equals(partnerId)) {
                throw new ConflictException("That account is already partner " + other.getCode());
            }
        });
        return u.getId();
    }

    private ReferralPartner find(Long id) {
        return partnerRepository.findById(id).orElseThrow(() -> new ResourceNotFoundException("ReferralPartner", "id", id));
    }

    private static String checkStatus(String raw) {
        String s = raw.trim().toLowerCase(Locale.ROOT);
        if (!STATUSES.contains(s)) throw new BadRequestException("Status must be one of " + STATUSES);
        return s;
    }

    private static String checkCommissionStatus(String raw) {
        String s = raw.trim().toLowerCase(Locale.ROOT);
        if (!Set.of(ReferralCommission.OWED, ReferralCommission.PAID, ReferralCommission.CANCELLED).contains(s)) {
            throw new BadRequestException("Status must be owed, paid or cancelled");
        }
        return s;
    }

    private Map<UUID, User> usersById(Collection<UUID> ids) {
        List<UUID> wanted = ids.stream().filter(Objects::nonNull).distinct().toList();
        if (wanted.isEmpty()) return Map.of();
        return userRepository.findAllById(wanted).stream().collect(Collectors.toMap(User::getId, Function.identity()));
    }

    private PartnerAdmin toAdmin(ReferralPartner p, List<Object[]> totals, long referredPayments, User user) {
        return PartnerAdmin.builder().id(p.getId()).code(p.getCode()).displayName(p.getDisplayName())
                .partnerType(p.getPartnerType()).status(p.getStatus())
                .commissionPercent(p.getCommissionPercent()).discountPercent(p.getDiscountPercent())
                .phone(p.getPhone()).email(p.getEmail()).socialLink(p.getSocialLink())
                .payoutDetails(p.getPayoutDetails()).applicationNote(p.getApplicationNote()).adminNote(p.getAdminNote())
                .userId(p.getUserId())
                .userEmail(user == null ? null : user.getEmail())
                .userName(user == null ? null : user.getFullName())
                .createdAt(p.getCreatedAt()).approvedAt(p.getApprovedAt())
                .referredPayments(referredPayments)
                .stats(ReferralPartnerService.stats(totals))
                .build();
    }

    private List<CommissionAdmin> toCommissionViews(List<ReferralCommission> rows) {
        if (rows.isEmpty()) return List.of();
        Map<Long, ReferralPartner> partners = partnerRepository.findAllById(
                        rows.stream().map(ReferralCommission::getPartnerId).distinct().toList()).stream()
                .collect(Collectors.toMap(ReferralPartner::getId, Function.identity()));
        Map<Long, Payment> payments = paymentRepository.findAllById(
                        rows.stream().map(ReferralCommission::getPaymentId).distinct().toList()).stream()
                .collect(Collectors.toMap(Payment::getId, Function.identity()));
        Map<UUID, User> users = usersById(rows.stream().map(ReferralCommission::getLearnerUserId).toList());
        return rows.stream().map(c -> {
            ReferralPartner p = partners.get(c.getPartnerId());
            Payment pay = payments.get(c.getPaymentId());
            User u = users.get(c.getLearnerUserId());
            return CommissionAdmin.builder().id(c.getId()).partnerId(c.getPartnerId())
                    .partnerName(p == null ? null : p.getDisplayName())
                    .partnerCode(p == null ? null : p.getCode())
                    .paymentId(c.getPaymentId())
                    .paymentReference(pay == null ? null : pay.getPaymentReference())
                    .learnerUserId(c.getLearnerUserId())
                    .learnerEmail(u == null ? null : u.getEmail())
                    .learnerName(u == null ? null : u.getFullName())
                    .baseAmountMinor(c.getBaseAmountMinor()).commissionPercent(c.getCommissionPercent())
                    .commissionMinor(c.getCommissionMinor()).status(c.getStatus())
                    .payoutReference(c.getPayoutReference()).paidAt(c.getPaidAt())
                    .cancelledAt(c.getCancelledAt()).cancelReason(c.getCancelReason())
                    .createdAt(c.getCreatedAt()).build();
        }).toList();
    }
}
