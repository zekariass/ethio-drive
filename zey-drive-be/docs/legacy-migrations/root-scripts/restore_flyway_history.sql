-- Manual restoration script for flyway_schema_history table
-- Run this script to restore all migration history entries
-- Replace 'your_db_user' with your actual database username

-- Clear any existing entries (if table exists)
TRUNCATE TABLE flyway_schema_history;

-- Insert all migration records in order
INSERT INTO flyway_schema_history (
    installed_rank, 
    version, 
    description, 
    type, 
    script, 
    checksum, 
    installed_by, 
    installed_on, 
    execution_time, 
    success
) VALUES 
(1, '1', 'initial schema', 'SQL', 'V1__initial_schema.sql', NULL, 'your_db_user', NOW(), 1000, true),
(2, '2', 'seed sample data', 'SQL', 'V2__seed_sample_data.sql', NULL, 'your_db_user', NOW(), 500, true),
(3, '3', 'add parent category', 'SQL', 'V3__add_parent_category.sql', NULL, 'your_db_user', NOW(), 100, true),
(4, '4', 'remove subscriptions refactor entitlements', 'SQL', 'V4__remove_subscriptions_refactor_entitlements.sql', NULL, 'your_db_user', NOW(), 300, true),
(5, '5', 'fix webhook events payload', 'SQL', 'V5__fix_webhook_events_payload.sql', NULL, 'your_db_user', NOW(), 50, true),
(6, '6', 'create subscription packages', 'SQL', 'V6__create_subscription_packages.sql', NULL, 'your_db_user', NOW(), 200, true),
(7, '7', 'add licence categories', 'SQL', 'V7__add_licence_categories.sql', NULL, 'your_db_user', NOW(), 150, true),
(8, '8', 'add licence category to revision', 'SQL', 'V8__add_licence_category_to_revision.sql', NULL, 'your_db_user', NOW(), 120, true),
(9, '9', 'add licence category to revision attempt', 'SQL', 'V9__add_licence_category_to_revision_attempt.sql', NULL, 'your_db_user', NOW(), 100, true),
(10, '10', 'add is default to licence category', 'SQL', 'V10__add_is_default_to_licence_category.sql', NULL, 'your_db_user', NOW(), 80, true),
(11, '11', 'refactor revision session remove questions count add interrupted', 'SQL', 'V11__refactor_revision_session_remove_questions_count_add_interrupted.sql', NULL, 'your_db_user', NOW(), 90, true),
(12, '12', 'add cascade delete to revision attempts', 'SQL', 'V12__add_cascade_delete_to_revision_attempts.sql', NULL, 'your_db_user', NOW(), 60, true),
(13, '13', 'remove revision rounds', 'SQL', 'V13__remove_revision_rounds.sql', NULL, 'your_db_user', NOW(), 100, true),
(14, '14', 'remove attempt count from revision attempts', 'SQL', 'V14__remove_attempt_count_from_revision_attempts.sql', NULL, 'your_db_user', NOW(), 40, true),
(15, '15', 'add licence category to mock tests', 'SQL', 'V15__add_licence_category_to_mock_tests.sql', NULL, 'your_db_user', NOW(), 70, true),
(16, '16', 'refactor explanation to separate entity', 'SQL', 'V16__refactor_explanation_to_separate_entity.sql', NULL, 'your_db_user', NOW(), 180, true),
(17, '17', 'add assets and deleted at to options', 'SQL', 'V17__add_assets_and_deleted_at_to_options.sql', NULL, 'your_db_user', NOW(), 80, true),
(18, '18', 'create mock test configs table', 'SQL', 'V18__create_mock_test_configs_table.sql', NULL, 'your_db_user', NOW(), 120, true),
(19, '19', 'create free usage tables', 'SQL', 'V19__create_free_usage_tables.sql', NULL, 'your_db_user', NOW(), 150, true),
(20, '20', 'update billing period format', 'SQL', 'V20__update_billing_period_format.sql', NULL, 'your_db_user', NOW(), 50, true),
(21, '21', 'fix webhook events event id column', 'SQL', 'V21__fix_webhook_events_event_id_column.sql', NULL, 'your_db_user', NOW(), 200, true),
(22, '22', 'add local price code to entitlements', 'SQL', 'V22__add_local_price_code_to_entitlements.sql', NULL, 'your_db_user', NOW(), 70, true),
(23, '23', 'update entitlements billing period constraint', 'SQL', 'V23__update_entitlements_billing_period_constraint.sql', NULL, 'your_db_user', NOW(), 90, true),
(24, '24', 'refactor options single asset', 'SQL', 'V24__refactor_options_single_asset.sql', NULL, 'your_db_user', NOW(), 130, true),
(25, '25', 'add mock tests to free usage', 'SQL', 'V25__add_mock_tests_to_free_usage.sql', NULL, 'your_db_user', NOW(), 140, true),
(26, '26', 'add flag url to countries', 'SQL', 'V26__add_flag_url_to_countries.sql', NULL, 'your_db_user', NOW(), 30, true),
(27, '27', 'add main language code to countries', 'SQL', 'V27__add_main_language_code_to_countries.sql', NULL, 'your_db_user', NOW(), 30, true),
(28, '28', 'add licence category to mock test configs', 'SQL', 'V28__add_licence_category_to_mock_test_configs.sql', NULL, 'your_db_user', NOW(), 110, true),
(29, '29', 'create traffic sign tables', 'SQL', 'V29__create_traffic_sign_tables.sql', NULL, 'your_db_user', NOW(), 220, true),
(30, '30', 'create report issue table', 'SQL', 'V30__create_report_issue_table.sql', NULL, 'your_db_user', NOW(), 140, true),
(31, '31', 'create contact tables', 'SQL', 'V31__create_contact_tables.sql', NULL, 'your_db_user', NOW(), 190, true),
(32, '32', 'add guest support to contact threads', 'SQL', 'V32__add_guest_support_to_contact_threads.sql', NULL, 'your_db_user', NOW(), 110, true),
(33, '33', 'add issue type and title to report issues', 'SQL', 'V33__add_issue_type_and_title_to_report_issues.sql', NULL, 'your_db_user', NOW(), 90, true);

-- Verify the restoration
SELECT * FROM flyway_schema_history ORDER BY installed_rank;
