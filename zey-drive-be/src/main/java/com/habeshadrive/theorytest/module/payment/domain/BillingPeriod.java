package com.habeshadrive.theorytest.module.payment.domain;

/**
 * Billing period utility for subscription packages
 * Format: {NUMBER}_{UNIT} where UNIT is DAY, WEEK, MONTH, or YEAR
 * Examples: "1_DAY", "1_WEEK", "2_WEEK", "1_MONTH", "3_MONTH", "1_YEAR"
 */
public class BillingPeriod {
    
    private static final int DAYS_PER_DAY = 1;
    private static final int DAYS_PER_WEEK = 7;
    private static final int DAYS_PER_MONTH = 30;
    private static final int DAYS_PER_YEAR = 365;
    
    /**
     * Validate a billing period string
     * Must contain WEEK, MONTH, or YEAR
     * 
     * @param period The period string to validate
     * @throws IllegalArgumentException if period is invalid
     */
    public static void validate(String period) {
        if (period == null || period.trim().isEmpty()) {
            throw new IllegalArgumentException("Billing period cannot be null or empty");
        }
        
        String upperPeriod = period.toUpperCase().trim();
        // Accept shorthand formats
        if (upperPeriod.equals("DAILY") || upperPeriod.equals("WEEKLY") || upperPeriod.equals("MONTHLY") || upperPeriod.equals("YEARLY")) {
            return;
        }
        if (!upperPeriod.contains("DAY") && !upperPeriod.contains("WEEK") && !upperPeriod.contains("MONTH") && !upperPeriod.contains("YEAR")) {
            throw new IllegalArgumentException("Billing period must contain DAY, WEEK, MONTH, or YEAR");
        }
    }
    
    /**
     * Calculate the number of days for a billing period
     * Parses the period string (e.g., "1_MONTH") and computes days
     * 
     * @param period The period string (e.g., "1_DAY", "1_WEEK", "2_MONTH", "1_YEAR")
     * @return The number of days
     * @throws IllegalArgumentException if period format is invalid
     */
    public static int getDays(String period) {
        if (period == null || period.trim().isEmpty()) {
            throw new IllegalArgumentException("Billing period cannot be null or empty");
        }
        
        String upperPeriod = period.toUpperCase().trim();
        
        // Handle shorthand formats first (before validate, since "DAILY" doesn't contain substring "DAY")
        switch (upperPeriod) {
            case "DAILY":
                return DAYS_PER_DAY;
            case "WEEKLY":
                return DAYS_PER_WEEK;
            case "MONTHLY":
                return DAYS_PER_MONTH;
            case "YEARLY":
                return DAYS_PER_YEAR;
        }
        
        String[] parts = upperPeriod.split("_");
        
        if (parts.length < 2) {
            throw new IllegalArgumentException("Invalid billing period format: " + period + ". Expected format: NUMBER_UNIT (e.g., 1_MONTH)");
        }
        
        try {
            int quantity = Integer.parseInt(parts[0]);
            String unit = parts[1];
            
            if (unit.contains("DAY") || unit.contains("DAILY")) {
                return quantity * DAYS_PER_DAY;
            } else if (unit.contains("WEEK")) {
                return quantity * DAYS_PER_WEEK;
            } else if (unit.contains("MONTH")) {
                return quantity * DAYS_PER_MONTH;
            } else if (unit.contains("YEAR")) {
                return quantity * DAYS_PER_YEAR;
            } else {
                throw new IllegalArgumentException("Unknown billing period unit: " + unit);
            }
        } catch (NumberFormatException e) {
            throw new IllegalArgumentException("Invalid billing period format: " + period + ". First part must be a number.", e);
        }
    }
    
    /**
     * Get human-readable display name for a billing period
     * 
     * @param period The period string (e.g., "1_DAY", "1_WEEK", "2_MONTH", "1_YEAR")
     * @return Human-readable display name (e.g., "1 Day", "1 Week", "2 Months", "1 Year")
     */
    public static String getDisplayName(String period) {
        if (period == null || period.trim().isEmpty()) {
            return period;
        }
        
        String upperPeriod = period.toUpperCase().trim();
        String[] parts = upperPeriod.split("_");
        
        if (parts.length < 2) {
            return period;
        }
        
        try {
            int quantity = Integer.parseInt(parts[0]);
            String unit = parts[1];
            
            String unitDisplay;
            if (unit.contains("DAY")) {
                unitDisplay = quantity == 1 ? "Day" : "Days";
            } else if (unit.contains("WEEK")) {
                unitDisplay = quantity == 1 ? "Week" : "Weeks";
            } else if (unit.contains("MONTH")) {
                unitDisplay = quantity == 1 ? "Month" : "Months";
            } else if (unit.contains("YEAR")) {
                unitDisplay = quantity == 1 ? "Year" : "Years";
            } else {
                unitDisplay = unit;
            }
            
            return quantity + " " + unitDisplay;
        } catch (NumberFormatException e) {
            return period;
        }
    }
}
