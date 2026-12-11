package com.habeshadrive.theorytest.module.payment.gateway;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SettlementAccountMatch {

    private Boolean matched;
    private Boolean ambiguous;
    private String matchConfidence;
    private String matchType;
    private Integer candidateCount;
    private String reason;

    public boolean isStrictlyMatched() {
        return Boolean.TRUE.equals(matched)
            && Boolean.FALSE.equals(ambiguous)
            && (candidateCount == null || candidateCount == 1)
            && ("high".equalsIgnoreCase(matchConfidence) || "exact".equalsIgnoreCase(matchConfidence));
    }
}
