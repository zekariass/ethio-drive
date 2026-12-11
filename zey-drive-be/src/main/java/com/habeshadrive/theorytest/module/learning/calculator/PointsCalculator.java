package com.habeshadrive.theorytest.module.learning.calculator;

import lombok.Builder;
import lombok.Data;
import org.springframework.stereotype.Component;

/**
 * Calculator for revision attempt points
 * 
 * Points Calculation Logic:
 * - Base Points: 10 (correct) or 0 (incorrect)
 * - Speed Bonus: +5 if timeTakenSeconds < 10
 * - Penalties:
 *   - Viewed explanation: -2
 *   - Viewed tip: -1
 * - Total = MAX(0, basePoints + bonusPoints + penalties)
 */
@Component
public class PointsCalculator {
    
    private static final int BASE_POINTS_CORRECT = 10;
    private static final int BASE_POINTS_INCORRECT = 0;
    private static final int SPEED_BONUS = 5;
    private static final int SPEED_THRESHOLD_SECONDS = 10;
    private static final int EXPLANATION_PENALTY = -2;
    private static final int TIP_PENALTY = -1;
    
    /**
     * Calculate points for a revision attempt
     */
    public PointsBreakdown calculatePoints(PointsInput input) {
        int basePoints = input.isCorrect ? BASE_POINTS_CORRECT : BASE_POINTS_INCORRECT;
        int speedBonus = 0;
        int penalties = 0;
        
        // Speed bonus only for correct answers
        if (input.isCorrect && input.timeTakenSeconds < SPEED_THRESHOLD_SECONDS) {
            speedBonus = SPEED_BONUS;
        }
        
        // Penalties for using help
        if (input.viewedExplanation) {
            penalties += EXPLANATION_PENALTY;
        }
        if (input.viewedTip) {
            penalties += TIP_PENALTY;
        }
        
        // Calculate total (minimum 0)
        int total = Math.max(0, basePoints + speedBonus + penalties);
        
        return PointsBreakdown.builder()
                .basePoints(basePoints)
                .speedBonus(speedBonus)
                .penalties(penalties)
                .totalPoints(total)
                .build();
    }
    
    @Data
    @Builder
    public static class PointsInput {
        private boolean isCorrect;
        private int timeTakenSeconds;
        private boolean viewedExplanation;
        private boolean viewedTip;
    }
    
    @Data
    @Builder
    public static class PointsBreakdown {
        private int basePoints;
        private int speedBonus;
        private int penalties;
        private int totalPoints;
    }
}
