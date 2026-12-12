package com.habeshadrive.theorytest.module.payment.gateway;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Map;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class NormalizedVerifyEtResult {

    private String requestId;
    private String processingStatus;
    private String status;
    private Boolean verified;
    private String bank;

    private BigDecimal amount;
    private BigDecimal settledAmount;
    private String currency;

    private String transactionNumber;
    private String receiptNumber;
    private String referenceNumber;

    private String transactionTimestamp;
    private Instant providerTransactionAt;

    /** Credited party as the receipt shows it (Veritas); may be masked, e.g. "1***1234". */
    private String receiverName;
    private String receiverAccount;

    private ConfirmationHistory confirmationHistory;
    private SettlementAccountMatch settlementAccountMatch;

    private Map<String, Object> rawPayload;
    private int httpStatus;
    private String errorCode;

    public boolean isTerminal() {
        return "completed".equalsIgnoreCase(processingStatus)
            || "failed".equalsIgnoreCase(processingStatus);
    }

    public boolean isQueued() {
        return "queued".equalsIgnoreCase(processingStatus)
            || "running".equalsIgnoreCase(processingStatus);
    }

    public boolean isSuccessful() {
        return "completed".equalsIgnoreCase(processingStatus)
            && "success".equalsIgnoreCase(status)
            && Boolean.TRUE.equals(verified);
    }

    public String canonicalTransactionId() {
        if (transactionNumber != null && !transactionNumber.isBlank()) {
            return transactionNumber.trim().toUpperCase();
        }
        if (receiptNumber != null && !receiptNumber.isBlank()) {
            return receiptNumber.trim().toUpperCase();
        }
        if (referenceNumber != null && !referenceNumber.isBlank()) {
            return referenceNumber.trim().toUpperCase();
        }
        return null;
    }

    public BigDecimal effectiveSettledAmount() {
        return settledAmount != null ? settledAmount : amount;
    }
}
