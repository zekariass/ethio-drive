package com.habeshadrive.theorytest.module.payment.domain;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;

/**
 * An account learners pay into for a manual-transfer method (a CBE account, a Telebirr number...).
 * Each field has a show flag: hidden fields are not sent to clients but are still used to check
 * that a verified transfer reached one of our accounts.
 */
@Entity
@Table(name = "payment_receiving_accounts")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PaymentReceivingAccount {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "payment_method_id", nullable = false)
    private PaymentMethod paymentMethod;

    @Column(length = 100)
    private String label;

    @Column(name = "bank_name", length = 100)
    private String bankName;

    @Column(name = "account_holder_name", length = 150)
    private String accountHolderName;

    @Column(name = "account_number", length = 50)
    private String accountNumber;

    @Column(name = "phone_number", length = 20)
    private String phoneNumber;

    @Column(columnDefinition = "TEXT")
    private String note;

    @Column(name = "show_bank_name", nullable = false)
    @Builder.Default
    private Boolean showBankName = true;

    @Column(name = "show_account_holder_name", nullable = false)
    @Builder.Default
    private Boolean showAccountHolderName = true;

    @Column(name = "show_account_number", nullable = false)
    @Builder.Default
    private Boolean showAccountNumber = true;

    @Column(name = "show_phone_number", nullable = false)
    @Builder.Default
    private Boolean showPhoneNumber = true;

    @Column(name = "show_note", nullable = false)
    @Builder.Default
    private Boolean showNote = true;

    @Column(name = "is_active", nullable = false)
    @Builder.Default
    private Boolean isActive = true;

    @Column(name = "display_order", nullable = false)
    @Builder.Default
    private Integer displayOrder = 0;

    @CreationTimestamp
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;
}
