-- =====================================================================================
-- HabeshaDrive Theory Test - Performance Indexes
-- =====================================================================================
-- Generated based on analysis of all 39 JPA repository query patterns and DB schema.
--
-- Notes:
--   - Primary keys and UNIQUE constraints already create implicit indexes; those are
--     NOT duplicated here.
--   - PostgreSQL does NOT auto-create indexes on foreign-key columns; many FK columns
--     are indexed below for JOIN/CASCADE performance.
--   - Composite indexes are ordered with equality columns first, range/sort columns last.
--   - Partial indexes are used where soft-delete (deleted_at IS NULL) or boolean filters
--     are dominant query patterns.
--   - All index names follow: idx_<table>_<columns|purpose>
--   - Use  CREATE INDEX IF NOT EXISTS  so the script is idempotent.
-- =====================================================================================

-- =====================================================================================
-- 1. users
-- =====================================================================================
-- Queries: findByEmailAndDeletedAtIsNull, findByIdAndDeletedAtIsNull, existsByEmailAndDeletedAtIsNull
-- email is already UNIQUE; add partial index for soft-delete filter used on every auth lookup.
CREATE INDEX IF NOT EXISTS idx_users_email_not_deleted
    ON public.users (email) WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_users_deleted_at
    ON public.users (deleted_at);


-- =====================================================================================
-- 2. refresh_tokens
-- =====================================================================================
-- Queries: revokeAllByUserId(user_id), deleteExpiredTokens(expires_at), findByTokenAndRevokedFalse
-- token is already UNIQUE.
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user_id
    ON public.refresh_tokens (user_id);

CREATE INDEX IF NOT EXISTS idx_refresh_tokens_expires_at
    ON public.refresh_tokens (expires_at);

CREATE INDEX IF NOT EXISTS idx_refresh_tokens_token_not_revoked
    ON public.refresh_tokens (token) WHERE revoked = false;


-- =====================================================================================
-- 3. email_verification_tokens
-- =====================================================================================
-- Queries: findByTokenAndUsedFalse, deleteExpiredTokens, deleteUnusedTokensByUserId
-- token is already UNIQUE.
CREATE INDEX IF NOT EXISTS idx_email_verification_tokens_user_id_used
    ON public.email_verification_tokens (user_id, used);

CREATE INDEX IF NOT EXISTS idx_email_verification_tokens_expires_at
    ON public.email_verification_tokens (expires_at);

CREATE INDEX IF NOT EXISTS idx_email_verification_tokens_token_unused
    ON public.email_verification_tokens (token) WHERE used = false;


-- =====================================================================================
-- 4. password_reset_tokens
-- =====================================================================================
-- Queries: findByTokenAndUsedFalse, deleteExpiredTokens, deleteUnusedTokensByUserId
-- token is already UNIQUE.
CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_user_id_used
    ON public.password_reset_tokens (user_id, used);

CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_expires_at
    ON public.password_reset_tokens (expires_at);

CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_token_unused
    ON public.password_reset_tokens (token) WHERE used = false;


-- =====================================================================================
-- 5. jurisdictions
-- =====================================================================================
-- Queries: findByCountryId, findByActiveTrueAndDeletedAtIsNull,
--          findByCountryIdAndActiveTrueAndDeletedAtIsNull
-- FK country_id not auto-indexed.
CREATE INDEX IF NOT EXISTS idx_jurisdictions_country_id
    ON public.jurisdictions (country_id);

CREATE INDEX IF NOT EXISTS idx_jurisdictions_active_not_deleted
    ON public.jurisdictions (country_id, active) WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_jurisdictions_deleted_at
    ON public.jurisdictions (deleted_at);


-- =====================================================================================
-- 6. categories
-- =====================================================================================
-- Queries: findByJurisdictionIdAndActiveTrueAndDeletedAtIsNull,
--          findByParentCategoryIdAndActiveTrueAndDeletedAtIsNull,
--          countByJurisdictionIdAndDeletedAtIsNull
-- jurisdiction_id is part of UNIQUE(jurisdiction_id, name), but composite queries need more.
CREATE INDEX IF NOT EXISTS idx_categories_jurisdiction_active_not_deleted
    ON public.categories (jurisdiction_id, active) WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_categories_parent_active_not_deleted
    ON public.categories (parent_category_id, active) WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_categories_parent_category_id
    ON public.categories (parent_category_id);

CREATE INDEX IF NOT EXISTS idx_categories_deleted_at
    ON public.categories (deleted_at);


-- =====================================================================================
-- 7. questions  (HIGH VOLUME)
-- =====================================================================================
-- Queries: findByCategoryIdAndActiveTrueAndDeletedAtIsNull (paginated + list + count),
--          findByIdAndDeletedAtIsNull, countByJurisdictionIdAndActiveTrue,
--          findRandomByCategoryId, findByCategoryIdAndActiveTrueAndDeletedAtIsNullAndIdNotIn
-- FK category_id not auto-indexed.
CREATE INDEX IF NOT EXISTS idx_questions_category_active_not_deleted
    ON public.questions (category_id, active) WHERE deleted_at IS NULL;

-- Covering index: active questions by category (helps count & list)
CREATE INDEX IF NOT EXISTS idx_questions_category_id
    ON public.questions (category_id);

CREATE INDEX IF NOT EXISTS idx_questions_deleted_at
    ON public.questions (deleted_at);


-- =====================================================================================
-- 8. options
-- =====================================================================================
-- UNIQUE(question_id, position) already covers findByQuestionIdOrderByPosition.
-- FK question_id is the leading column of the UNIQUE index, so lookups are covered.
-- No additional indexes needed.


-- =====================================================================================
-- 9. tips
-- =====================================================================================
-- Queries: findByQuestionIdAndActiveTrue
CREATE INDEX IF NOT EXISTS idx_tips_question_active
    ON public.tips (question_id) WHERE active = true;


-- =====================================================================================
-- 10. explanations
-- =====================================================================================
-- UNIQUE on question_id already covers findByQuestionIdAndDeletedAtIsNull.
-- Add partial index for soft-delete filter.
CREATE INDEX IF NOT EXISTS idx_explanations_question_not_deleted
    ON public.explanations (question_id) WHERE deleted_at IS NULL;


-- =====================================================================================
-- 11. licence_categories
-- =====================================================================================
-- UNIQUE(jurisdiction_id, code) covers findByJurisdictionIdAndCode and findByJurisdictionId.
-- Additional index for is_default queries.
CREATE INDEX IF NOT EXISTS idx_licence_categories_jurisdiction_default
    ON public.licence_categories (jurisdiction_id, is_default) WHERE is_default = true;


-- =====================================================================================
-- 12. licence_category_questions  (HIGH VOLUME - join table)
-- =====================================================================================
-- UNIQUE(licence_category_id, question_id) covers licence_category_id leading queries.
-- Reverse lookup by question_id needs its own index.
CREATE INDEX IF NOT EXISTS idx_licence_category_questions_question_id
    ON public.licence_category_questions (question_id);


-- =====================================================================================
-- 13. mock_test_configs
-- =====================================================================================
-- UNIQUE(jurisdiction_id, licence_category_id) covers most queries.
-- Reverse lookup by licence_category_id.
CREATE INDEX IF NOT EXISTS idx_mock_test_configs_licence_category_id
    ON public.mock_test_configs (licence_category_id);


-- =====================================================================================
-- 14. revision_sessions  (VERY HIGH VOLUME)
-- =====================================================================================
-- Queries: findByUserId, existsByUserIdAndCategoryIdAndIsCompleteFalse,
--          existsByUserIdAndCategoryIdAndLicenceCategoryIdAndIsCompleteFalse,
--          findTop5ByUserIdOrderByCreatedAtDesc,
--          findFirstByUserIdAndCategoryIdAndLicenceCategoryIdOrderByCreatedAtDesc,
--          deleteByUserIdAndCategoryIdAndLicenceCategoryId,
--          findByUserIdAndCategoryIdAndIsCompleteTrueOrderByIdDesc

-- Core composite for user+category+licence+complete (covers most queries)
CREATE INDEX IF NOT EXISTS idx_revision_sessions_user_category_licence_complete
    ON public.revision_sessions (user_id, category_id, licence_category_id, is_complete);

-- User+category composite (for queries without licence_category)
CREATE INDEX IF NOT EXISTS idx_revision_sessions_user_category_complete
    ON public.revision_sessions (user_id, category_id, is_complete);

-- Recent sessions by user (findTop5ByUserIdOrderByCreatedAtDesc)
CREATE INDEX IF NOT EXISTS idx_revision_sessions_user_created_desc
    ON public.revision_sessions (user_id, created_at DESC);

-- Recent sessions by user+licence (findTop5ByUserIdAndLicenceCategoryIdOrderByCreatedAtDesc)
CREATE INDEX IF NOT EXISTS idx_revision_sessions_user_licence_created_desc
    ON public.revision_sessions (user_id, licence_category_id, created_at DESC);

-- FK indexes
CREATE INDEX IF NOT EXISTS idx_revision_sessions_category_id
    ON public.revision_sessions (category_id);

CREATE INDEX IF NOT EXISTS idx_revision_sessions_licence_category_id
    ON public.revision_sessions (licence_category_id);

CREATE INDEX IF NOT EXISTS idx_revision_sessions_last_question_attempted_id
    ON public.revision_sessions (last_question_attempted_id);


-- =====================================================================================
-- 15. revision_attempts  (VERY HIGH VOLUME - heaviest table)
-- =====================================================================================
-- Queries: findBySession_Id, findByUserId, findByUserIdAndQuestion_Id,
--          countBySession_IdAndQuestion_Id, findAnsweredQuestionIdsBySessionId,
--          findCorrectlyAnsweredQuestionIds (user_id + is_correct + question subquery),
--          findByUserIdAndLicenceCategory_Id,
--          countAttemptedQuestionsByUserAndCategory, countCorrectQuestionsByUserAndCategory
-- UNIQUE(user_id, question_id, session_id) covers some lookups.

-- Session-based lookups (findBySession_Id, findAnsweredQuestionIdsBySessionId)
CREATE INDEX IF NOT EXISTS idx_revision_attempts_session_id
    ON public.revision_attempts (session_id);

-- Session+question (countBySession_IdAndQuestion_Id)
CREATE INDEX IF NOT EXISTS idx_revision_attempts_session_question
    ON public.revision_attempts (session_id, question_id);

-- User+correct answers (findCorrectlyAnsweredQuestionIds, countCorrectQuestionsByUserAndCategory)
CREATE INDEX IF NOT EXISTS idx_revision_attempts_user_correct
    ON public.revision_attempts (user_id, is_correct, question_id);

-- User+licence category (findByUserIdAndLicenceCategory_Id)
CREATE INDEX IF NOT EXISTS idx_revision_attempts_user_licence
    ON public.revision_attempts (user_id, licence_category_id);

-- User+question ordering (findByUserIdAndQuestion_IdOrderByCreatedAtDesc)
CREATE INDEX IF NOT EXISTS idx_revision_attempts_user_question_created
    ON public.revision_attempts (user_id, question_id, created_at DESC);

-- FK indexes
CREATE INDEX IF NOT EXISTS idx_revision_attempts_question_id
    ON public.revision_attempts (question_id);

CREATE INDEX IF NOT EXISTS idx_revision_attempts_selected_option_id
    ON public.revision_attempts (selected_option_id);

CREATE INDEX IF NOT EXISTS idx_revision_attempts_licence_category_id
    ON public.revision_attempts (licence_category_id);


-- =====================================================================================
-- 16. mock_tests  (HIGH VOLUME)
-- =====================================================================================
-- Queries: findByUserId, findByUserIdAndStatus, findByStatus,
--          findByJurisdictionId, findByJurisdictionIdAndStatus,
--          findByUserIdAndJurisdictionIdAndLicenceCategoryId,
--          findByUserIdAndJurisdictionIdAndLicenceCategoryIdAndStatus

-- Core composite for user+jurisdiction+licence+status (covers most specific queries)
CREATE INDEX IF NOT EXISTS idx_mock_tests_user_jurisdiction_licence_status
    ON public.mock_tests (user_id, jurisdiction_id, licence_category_id, status);

-- User+status (common paginated query)
CREATE INDEX IF NOT EXISTS idx_mock_tests_user_status
    ON public.mock_tests (user_id, status);

-- Jurisdiction+status (admin queries)
CREATE INDEX IF NOT EXISTS idx_mock_tests_jurisdiction_status
    ON public.mock_tests (jurisdiction_id, status);

-- Status alone (admin filtering)
CREATE INDEX IF NOT EXISTS idx_mock_tests_status
    ON public.mock_tests (status);

-- FK indexes
CREATE INDEX IF NOT EXISTS idx_mock_tests_user_id
    ON public.mock_tests (user_id);

CREATE INDEX IF NOT EXISTS idx_mock_tests_jurisdiction_id
    ON public.mock_tests (jurisdiction_id);

CREATE INDEX IF NOT EXISTS idx_mock_tests_licence_category_id
    ON public.mock_tests (licence_category_id);


-- =====================================================================================
-- 17. mock_test_items  (HIGH VOLUME)
-- =====================================================================================
-- UNIQUE(mock_test_id, question_order) covers ordered lookups.
-- Composite for question lookup within a test.
CREATE INDEX IF NOT EXISTS idx_mock_test_items_mock_test_question
    ON public.mock_test_items (mock_test_id, question_id);

-- FK indexes
CREATE INDEX IF NOT EXISTS idx_mock_test_items_question_id
    ON public.mock_test_items (question_id);

CREATE INDEX IF NOT EXISTS idx_mock_test_items_selected_option_id
    ON public.mock_test_items (selected_option_id);


-- =====================================================================================
-- 18. leaderboard_entries
-- =====================================================================================
-- UNIQUE(user_id, jurisdiction_id, period_type) covers per-user lookups.
-- Ranking query: ORDER BY total_points DESC, avg_time_seconds ASC
CREATE INDEX IF NOT EXISTS idx_leaderboard_entries_jurisdiction_period_ranking
    ON public.leaderboard_entries (jurisdiction_id, period_type, total_points DESC, avg_time_seconds ASC);


-- =====================================================================================
-- 19. entitlements  (HIGH VOLUME)
-- =====================================================================================
-- Queries: findByUserIdAndDeletedAtIsNull, findActiveEntitlement (user+jurisdiction+status+dates),
--          findByStripeSubscriptionId, findByStripeCustomerIdAndJurisdiction_Id,
--          findByJurisdiction_IdAndStatusAndDeletedAtIsNull, hasActiveEntitlement

-- User+jurisdiction+status for active entitlement checks (most critical query)
CREATE INDEX IF NOT EXISTS idx_entitlements_user_jurisdiction_status_not_deleted
    ON public.entitlements (user_id, jurisdiction_id, status) WHERE deleted_at IS NULL;

-- User entitlements (findByUserIdAndDeletedAtIsNull)
CREATE INDEX IF NOT EXISTS idx_entitlements_user_not_deleted
    ON public.entitlements (user_id) WHERE deleted_at IS NULL;

-- Stripe subscription lookup
CREATE INDEX IF NOT EXISTS idx_entitlements_stripe_subscription_id
    ON public.entitlements (stripe_subscription_id) WHERE stripe_subscription_id IS NOT NULL;

-- Stripe customer + jurisdiction
CREATE INDEX IF NOT EXISTS idx_entitlements_stripe_customer_jurisdiction
    ON public.entitlements (stripe_customer_id, jurisdiction_id) WHERE stripe_customer_id IS NOT NULL;

-- Jurisdiction+status (admin queries)
CREATE INDEX IF NOT EXISTS idx_entitlements_jurisdiction_status_not_deleted
    ON public.entitlements (jurisdiction_id, status) WHERE deleted_at IS NULL;

-- Temporal columns for expiration checks
CREATE INDEX IF NOT EXISTS idx_entitlements_expires_at
    ON public.entitlements (expires_at);

CREATE INDEX IF NOT EXISTS idx_entitlements_current_period_end
    ON public.entitlements (current_period_end);

-- FK indexes
CREATE INDEX IF NOT EXISTS idx_entitlements_user_id
    ON public.entitlements (user_id);

CREATE INDEX IF NOT EXISTS idx_entitlements_jurisdiction_id
    ON public.entitlements (jurisdiction_id);


-- =====================================================================================
-- 20. payments
-- =====================================================================================
-- Queries: findByUserId, findByUserIdAndJurisdiction_Id, findByUserIdAndStatus,
--          findByEntitlement_Id, findByProviderRef
-- stripe_session_id is already UNIQUE.

CREATE INDEX IF NOT EXISTS idx_payments_user_id
    ON public.payments (user_id);

CREATE INDEX IF NOT EXISTS idx_payments_user_jurisdiction
    ON public.payments (user_id, jurisdiction_id);

CREATE INDEX IF NOT EXISTS idx_payments_user_status
    ON public.payments (user_id, status);

CREATE INDEX IF NOT EXISTS idx_payments_entitlement_id
    ON public.payments (entitlement_id);

CREATE INDEX IF NOT EXISTS idx_payments_jurisdiction_id
    ON public.payments (jurisdiction_id);

CREATE INDEX IF NOT EXISTS idx_payments_provider_ref
    ON public.payments (provider_ref) WHERE provider_ref IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_payments_subscription_package_id
    ON public.payments (subscription_package_id);


-- =====================================================================================
-- 21. subscription_packages
-- =====================================================================================
-- UNIQUE on code and (jurisdiction_id, period) covers most lookups.
-- Active packages for a jurisdiction, ordered by amount.
CREATE INDEX IF NOT EXISTS idx_subscription_packages_jurisdiction_active_amount
    ON public.subscription_packages (jurisdiction_id, is_active, amount_minor);

-- Stripe price lookup
CREATE INDEX IF NOT EXISTS idx_subscription_packages_stripe_price_id
    ON public.subscription_packages (stripe_price_id) WHERE stripe_price_id IS NOT NULL;

-- Text search support (name/code search queries use LIKE)
CREATE INDEX IF NOT EXISTS idx_subscription_packages_name_lower
    ON public.subscription_packages (LOWER(name));

CREATE INDEX IF NOT EXISTS idx_subscription_packages_code_lower
    ON public.subscription_packages (LOWER(code));


-- =====================================================================================
-- 22. user_jurisdictions
-- =====================================================================================
-- UNIQUE(user_id, jurisdiction_id) covers per-user-jurisdiction lookups.
-- Additional for active jurisdiction lookup and FK.
CREATE INDEX IF NOT EXISTS idx_user_jurisdictions_user_active
    ON public.user_jurisdictions (user_id, is_active) WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_user_jurisdictions_jurisdiction_id
    ON public.user_jurisdictions (jurisdiction_id);


-- =====================================================================================
-- 23. user_activities  (HIGH VOLUME)
-- =====================================================================================
-- Queries: findByUserId (paginated), findByActivityType (paginated)
CREATE INDEX IF NOT EXISTS idx_user_activities_user_id_created
    ON public.user_activities (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_user_activities_activity_type
    ON public.user_activities (activity_type, created_at DESC);


-- =====================================================================================
-- 24. user_settings
-- =====================================================================================
-- UNIQUE(user_id, setting_name) covers all queries. No additional indexes needed.


-- =====================================================================================
-- 25. user_languages
-- =====================================================================================
-- UNIQUE(user_id, jurisdiction_id, language_id) covers composite lookups.
-- FK reverse lookups.
CREATE INDEX IF NOT EXISTS idx_user_languages_language_id
    ON public.user_languages (language_id);

CREATE INDEX IF NOT EXISTS idx_user_languages_jurisdiction_id
    ON public.user_languages (jurisdiction_id);


-- =====================================================================================
-- 26. user_free_usage
-- =====================================================================================
-- UNIQUE(user_id, jurisdiction_id) covers all queries.
-- FK index.
CREATE INDEX IF NOT EXISTS idx_user_free_usage_jurisdiction_id
    ON public.user_free_usage (jurisdiction_id);


-- =====================================================================================
-- 27. free_usage_configs
-- =====================================================================================
-- UNIQUE(jurisdiction_id) covers all queries. FK index for updated_by.
CREATE INDEX IF NOT EXISTS idx_free_usage_configs_updated_by
    ON public.free_usage_configs (updated_by);


-- =====================================================================================
-- 28. jurisdiction_languages
-- =====================================================================================
-- UNIQUE(jurisdiction_id, language_id) covers composite lookups.
-- Reverse FK + active filter.
CREATE INDEX IF NOT EXISTS idx_jurisdiction_languages_language_id
    ON public.jurisdiction_languages (language_id);

CREATE INDEX IF NOT EXISTS idx_jurisdiction_languages_jurisdiction_active
    ON public.jurisdiction_languages (jurisdiction_id, is_active) WHERE is_active = true;


-- =====================================================================================
-- 29. contact_threads
-- =====================================================================================
-- Queries: findByUserIdOrderByCreatedAtDesc, findByUserIdAndStatusOrderByCreatedAtDesc,
--          findByGuestEmailOrderByCreatedAtDesc, findByStatusOrderByCreatedAtDesc,
--          findByIdAndUserId, findByIdAndGuestEmail, findByReferenceAndGuestEmail
-- reference is already UNIQUE.
CREATE INDEX IF NOT EXISTS idx_contact_threads_user_created
    ON public.contact_threads (user_id, created_at DESC) WHERE user_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_contact_threads_user_status_created
    ON public.contact_threads (user_id, status, created_at DESC) WHERE user_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_contact_threads_guest_email_created
    ON public.contact_threads (guest_email, created_at DESC) WHERE guest_email IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_contact_threads_status_created
    ON public.contact_threads (status, created_at DESC);


-- =====================================================================================
-- 30. contact_messages
-- =====================================================================================
-- Queries: findByThreadIdOrderByCreatedAtAsc
-- FK thread_id not auto-indexed.
CREATE INDEX IF NOT EXISTS idx_contact_messages_thread_created
    ON public.contact_messages (thread_id, created_at ASC);


-- =====================================================================================
-- 31. report_issues
-- =====================================================================================
-- Queries: findByIdAndUserId, findByUserIdOrderByCreatedAtDesc,
--          findByUserIdAndStatusOrderByCreatedAtDesc, findByStatusOrderByCreatedAtDesc
CREATE INDEX IF NOT EXISTS idx_report_issues_user_created
    ON public.report_issues (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_report_issues_user_status_created
    ON public.report_issues (user_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_report_issues_status_created
    ON public.report_issues (status, created_at DESC);

-- FK indexes
CREATE INDEX IF NOT EXISTS idx_report_issues_jurisdiction_id
    ON public.report_issues (jurisdiction_id);

CREATE INDEX IF NOT EXISTS idx_report_issues_question_id
    ON public.report_issues (question_id);


-- =====================================================================================
-- 32. question_reports
-- =====================================================================================
-- Queries: findByStatus, findByQuestionId, findByUserId (all paginated)
CREATE INDEX IF NOT EXISTS idx_question_reports_status
    ON public.question_reports (status);

CREATE INDEX IF NOT EXISTS idx_question_reports_question_id
    ON public.question_reports (question_id);

CREATE INDEX IF NOT EXISTS idx_question_reports_user_id
    ON public.question_reports (user_id);


-- =====================================================================================
-- 33. question_flags
-- =====================================================================================
-- UNIQUE(user_id, question_id) covers findByUserIdAndQuestionId, existsByUserIdAndQuestionId,
-- and findByUserId (user_id is leading column).
-- No additional indexes needed.


-- =====================================================================================
-- 34. traffic_sign_categories
-- =====================================================================================
-- UNIQUE(jurisdiction_id, name) covers jurisdiction lookups.
-- Soft-delete and active filter.
CREATE INDEX IF NOT EXISTS idx_traffic_sign_categories_jurisdiction_active_not_deleted
    ON public.traffic_sign_categories (jurisdiction_id, is_active) WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_traffic_sign_categories_deleted_at
    ON public.traffic_sign_categories (deleted_at);


-- =====================================================================================
-- 35. traffic_signs
-- =====================================================================================
-- Queries: findByCategoryIdAndDeletedAtIsNull, findByCategoryIdAndIsActiveTrueAndDeletedAtIsNull
-- FK category_id not auto-indexed.
CREATE INDEX IF NOT EXISTS idx_traffic_signs_category_active_not_deleted
    ON public.traffic_signs (category_id, is_active) WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_traffic_signs_category_id
    ON public.traffic_signs (category_id);

CREATE INDEX IF NOT EXISTS idx_traffic_signs_deleted_at
    ON public.traffic_signs (deleted_at);


-- =====================================================================================
-- 36. webhook_events
-- =====================================================================================
-- stripe_event_id is already UNIQUE.
-- Queries: findByProcessed, findByEventType
CREATE INDEX IF NOT EXISTS idx_webhook_events_processed
    ON public.webhook_events (processed);

CREATE INDEX IF NOT EXISTS idx_webhook_events_event_type
    ON public.webhook_events (event_type);

CREATE INDEX IF NOT EXISTS idx_webhook_events_created_at
    ON public.webhook_events (created_at DESC);


-- =====================================================================================
-- 37. system_config
-- =====================================================================================
-- UNIQUE(jurisdiction_id, name) covers all queries. No additional indexes needed.


-- =====================================================================================
-- 38. flyway_schema_history
-- =====================================================================================
-- success column for querying migration status
CREATE INDEX IF NOT EXISTS idx_flyway_schema_history_success
    ON public.flyway_schema_history (success);


-- =====================================================================================
-- ANALYZE all tables to update planner statistics after index creation
-- =====================================================================================
ANALYZE public.users;
ANALYZE public.refresh_tokens;
ANALYZE public.email_verification_tokens;
ANALYZE public.password_reset_tokens;
ANALYZE public.jurisdictions;
ANALYZE public.categories;
ANALYZE public.questions;
ANALYZE public.options;
ANALYZE public.tips;
ANALYZE public.explanations;
ANALYZE public.licence_categories;
ANALYZE public.licence_category_questions;
ANALYZE public.mock_test_configs;
ANALYZE public.revision_sessions;
ANALYZE public.revision_attempts;
ANALYZE public.mock_tests;
ANALYZE public.mock_test_items;
ANALYZE public.leaderboard_entries;
ANALYZE public.entitlements;
ANALYZE public.payments;
ANALYZE public.subscription_packages;
ANALYZE public.user_jurisdictions;
ANALYZE public.user_activities;
ANALYZE public.user_settings;
ANALYZE public.user_languages;
ANALYZE public.user_free_usage;
ANALYZE public.free_usage_configs;
ANALYZE public.jurisdiction_languages;
ANALYZE public.contact_threads;
ANALYZE public.contact_messages;
ANALYZE public.report_issues;
ANALYZE public.question_reports;
ANALYZE public.question_flags;
ANALYZE public.traffic_sign_categories;
ANALYZE public.traffic_signs;
ANALYZE public.webhook_events;
ANALYZE public.system_config;
ANALYZE public.countries;
ANALYZE public.languages;
