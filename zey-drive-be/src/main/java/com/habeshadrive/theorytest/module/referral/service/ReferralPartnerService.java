package com.habeshadrive.theorytest.module.referral.service;

import com.habeshadrive.theorytest.common.exception.BadRequestException;
import com.habeshadrive.theorytest.common.exception.ConflictException;
import com.habeshadrive.theorytest.common.exception.ResourceNotFoundException;
import com.habeshadrive.theorytest.common.util.TransactionLocks;
import com.habeshadrive.theorytest.module.payment.domain.SubscriptionPackage;
import com.habeshadrive.theorytest.module.payment.repository.SubscriptionPackageRepository;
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

import java.security.SecureRandom;
import java.text.Normalizer;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

/**
 * The partner's side of referrals: apply, see their code and earnings, keep contact and payout details
 * current. Also the public code lookup and the learner's price preview at checkout.
 */
@Service
@RequiredArgsConstructor
public class ReferralPartnerService {

    public static final Set<String> TYPES = Set.of("instructor", "school", "influencer", "other");
    private static final int RECENT_COMMISSIONS = 100;
    private static final SecureRandom RANDOM = new SecureRandom();

    private final ReferralPartnerRepository partnerRepository;
    private final ReferralCommissionRepository commissionRepository;
    private final SubscriptionPackageRepository packageRepository;
    private final UserRepository userRepository;
    private final ReferralService referralService;
    private final TransactionLocks transactionLocks;

    // ---------- public / learner ----------

    @Transactional(readOnly = true)
    public CodeInfo codeInfo(String rawCode) {
        String code = ReferralService.normaliseCode(rawCode);
        ReferralPartner p = code == null ? null : partnerRepository.findByCode(code).orElse(null);
        if (p == null || !p.isApproved()) return CodeInfo.builder().code(code).valid(false).build();
        return CodeInfo.builder().code(p.getCode()).valid(true)
                .displayName(p.getDisplayName()).discountPercent(p.getDiscountPercent()).build();
    }

    @Transactional(readOnly = true)
    public QuoteView quote(UUID userId, String rawCode, Long packageId) {
        SubscriptionPackage pkg = packageRepository.findById(packageId)
                .orElseThrow(() -> new ResourceNotFoundException("SubscriptionPackage", "id", packageId));
        String code = ReferralService.normaliseCode(rawCode);
        long current = pkg.effectivePriceMinor(Instant.now());
        QuoteView.QuoteViewBuilder out = QuoteView.builder().code(code).currency(pkg.getCurrency())
                .listMinor(current).payableMinor(current).discountMinor(0);
        // Ask first (no exception), so nothing here marks the transaction rollback-only.
        ReferralService.Check c = referralService.check(userId, code);
        if (!c.valid()) return out.valid(false).reason(c.reason()).build();
        ReferralService.Quote q = referralService.quote(userId, pkg, code, Instant.now());
        return out.valid(true).partnerName(q.partner().getDisplayName())
                .discountPercent(q.partner().getDiscountPercent())
                .listMinor(q.listMinor()).payableMinor(q.payableMinor()).discountMinor(q.discountMinor()).build();
    }

    // ---------- partner self-service ----------

    @Transactional(readOnly = true)
    public Me me(UUID userId) {
        ReferralPartner p = partnerRepository.findByUserId(userId).orElse(null);
        if (p == null) return Me.builder().commissions(List.of()).build();
        List<PartnerCommission> recent = commissionRepository.findByPartnerIdOrderByCreatedAtDesc(p.getId()).stream()
                .limit(RECENT_COMMISSIONS)
                .map(c -> PartnerCommission.builder().id(c.getId()).baseAmountMinor(c.getBaseAmountMinor())
                        .commissionPercent(c.getCommissionPercent()).commissionMinor(c.getCommissionMinor())
                        .status(c.getStatus()).payoutReference(c.getPayoutReference())
                        .createdAt(c.getCreatedAt()).paidAt(c.getPaidAt()).build())
                .toList();
        return Me.builder().partner(toSelf(p)).stats(stats(commissionRepository.totalsFor(p.getId())))
                .commissions(recent).build();
    }

    /** A signed-in user asks to become a partner; an admin approves. A rejected applicant may apply again. */
    @Transactional
    public Me apply(UUID userId, ApplyRequest r) {
        User user = userRepository.findByIdAndDeletedAtIsNull(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", userId));
        if (Boolean.TRUE.equals(user.getIsGuest())) {
            throw new BadRequestException("Create an account (email or phone) before applying");
        }
        transactionLocks.lock("referral-partner:" + userId);
        ReferralPartner p = partnerRepository.findByUserId(userId).orElse(null);
        if (p != null && !ReferralPartner.REJECTED.equals(p.getStatus())) {
            throw new ConflictException("You have already applied");
        }
        String wanted = ReferralService.normaliseCode(r.getPreferredCode());
        if (p == null) {
            p = ReferralPartner.builder().userId(userId).build();
            p.setCode(wanted != null ? claimCode(wanted, null) : generateCode(r.getDisplayName()));
        } else if (wanted != null && !wanted.equals(p.getCode())) {
            p.setCode(claimCode(wanted, p.getId()));
        }
        p.setDisplayName(r.getDisplayName().trim());
        p.setPartnerType(partnerType(r.getPartnerType()));
        p.setPhone(trim(r.getPhone()));
        p.setEmail(trim(r.getEmail()) != null ? trim(r.getEmail()) : user.getEmail());
        p.setSocialLink(trim(r.getSocialLink()));
        p.setApplicationNote(trim(r.getNote()));
        if (r.getPayoutDetails() != null) p.setPayoutDetails(trim(r.getPayoutDetails()));
        p.setStatus(ReferralPartner.PENDING);
        p.setApprovedAt(null);
        p.setApprovedBy(null);
        partnerRepository.save(p);
        return me(userId);
    }

    @Transactional
    public Me updateSelf(UUID userId, SelfUpdateRequest r) {
        ReferralPartner p = partnerRepository.findByUserId(userId)
                .orElseThrow(() -> new ResourceNotFoundException("You have not applied to be a partner"));
        if (r.getPhone() != null) p.setPhone(trim(r.getPhone()));
        if (r.getEmail() != null) p.setEmail(trim(r.getEmail()));
        if (r.getSocialLink() != null) p.setSocialLink(trim(r.getSocialLink()));
        if (r.getPayoutDetails() != null) p.setPayoutDetails(trim(r.getPayoutDetails()));
        partnerRepository.save(p);
        return me(userId);
    }

    // ---------- shared with the back office ----------

    static PartnerSelf toSelf(ReferralPartner p) {
        return PartnerSelf.builder().id(p.getId()).code(p.getCode()).displayName(p.getDisplayName())
                .partnerType(p.getPartnerType()).status(p.getStatus())
                .commissionPercent(p.getCommissionPercent()).discountPercent(p.getDiscountPercent())
                .phone(p.getPhone()).email(p.getEmail()).socialLink(p.getSocialLink())
                .payoutDetails(p.getPayoutDetails()).applicationNote(p.getApplicationNote())
                .createdAt(p.getCreatedAt()).approvedAt(p.getApprovedAt()).build();
    }

    /** Totals rows [partnerId, status, count, sum] of one partner into stats. */
    static Stats stats(List<Object[]> rows) {
        long owed = 0, paid = 0, owedCount = 0, paidCount = 0;
        for (Object[] row : rows) {
            String status = (String) row[1];
            long count = ((Number) row[2]).longValue();
            long sum = ((Number) row[3]).longValue();
            if (ReferralCommission.OWED.equals(status)) { owed += sum; owedCount += count; }
            else if (ReferralCommission.PAID.equals(status)) { paid += sum; paidCount += count; }
        }
        return Stats.builder().students(owedCount + paidCount).owedMinor(owed).paidMinor(paid)
                .owedCount(owedCount).paidCount(paidCount).build();
    }

    static String partnerType(String raw) {
        if (raw == null || raw.isBlank()) return "other";
        String t = raw.trim().toLowerCase(Locale.ROOT);
        if (!TYPES.contains(t)) throw new BadRequestException("Partner type must be one of " + TYPES);
        return t;
    }

    static String trim(String s) {
        if (s == null) return null;
        String t = s.trim();
        return t.isEmpty() ? null : t;
    }

    /** Takes {@code code} (already normalised) for a partner, or refuses when it is malformed or taken by another. */
    public String claimCode(String code, Long partnerId) {
        if (code == null || !code.matches("[A-Z0-9]{3,20}")) {
            throw new BadRequestException("A code is 3 to 20 letters (A-Z) and digits");
        }
        transactionLocks.lock("referral-code:" + code);
        partnerRepository.findByCode(code).ifPresent(other -> {
            if (!other.getId().equals(partnerId)) throw new ConflictException("The code " + code + " is taken");
        });
        return code;
    }

    /** A free code from the name (latin letters, up to 8) and three digits; ZD and six digits when the name has none. */
    public String generateCode(String name) {
        String ascii = name == null ? "" : Normalizer.normalize(name, Normalizer.Form.NFD);
        String base = ascii.toUpperCase(Locale.ROOT).replaceAll("[^A-Z0-9]", "");
        if (base.length() > 8) base = base.substring(0, 8);
        boolean fromName = base.length() >= 3;
        for (int attempt = 0; attempt < 30; attempt++) {
            String code = fromName
                    ? base + (100 + RANDOM.nextInt(900))
                    : "ZD" + (100000 + RANDOM.nextInt(900000));
            transactionLocks.lock("referral-code:" + code);
            if (!partnerRepository.existsByCode(code)) return code;
            if (attempt == 9) fromName = false;
        }
        throw new ConflictException("Could not make a free code; choose one");
    }
}
