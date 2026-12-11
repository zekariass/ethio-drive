-- =====================================================================================
-- V2__seed_ethiopia.sql : reference data for the Ethiopian app
-- Everything here is editable by an admin afterwards (prices, mock configs, payment
-- method instructions, licence categories). No real account numbers or secrets.
-- =====================================================================================

-- Country and the single jurisdiction (selection is hidden in the clients)
INSERT INTO countries (country_code, name, main_language_code, active)
VALUES ('ET', 'Ethiopia', 'am', TRUE);

INSERT INTO jurisdictions (country_id, region_code, code, name, active)
SELECT id, NULL, 'ET', 'Ethiopia', TRUE FROM countries WHERE country_code = 'ET';

-- Languages: am is the source; om/ti/en present, UI-enabled, not yet content-enabled
INSERT INTO languages (code, name, native_name, is_source, is_ui_enabled, is_content_enabled, sort_order) VALUES
    ('am', 'Amharic',      'አማርኛ',        TRUE,  TRUE, TRUE,  10),
    ('om', 'Afaan Oromoo', 'Afaan Oromoo', FALSE, TRUE, FALSE, 20),
    ('ti', 'Tigrinya',     'ትግርኛ',         FALSE, TRUE, FALSE, 30),
    ('en', 'English',      'English',      FALSE, TRUE, FALSE, 40);

INSERT INTO jurisdiction_languages (jurisdiction_id, language_id, is_primary, is_active, is_public)
SELECT j.id, l.id, l.code = 'am', TRUE, TRUE
FROM jurisdictions j CROSS JOIN languages l
WHERE j.code = 'ET';

-- -------------------------------------------------------------------------------------
-- Licence categories (book §1.4.1, "የአሽከርካሪ ብቃት ማረጋገጫ ፈቃድ ምድቦች").
-- Codes are Latin transliterations of the Amharic category letters:
--   ሞ → MOTO, አ → AUTO, ታ1/ታ2 → TAXI1/TAXI2, ህ1/ህ2 → PUBLIC1/PUBLIC2,
--   ደ1/ደ2 → DRY1/DRY2 (ደረቅ ጭነት), ፈ1/ፈ2 → LIQUID1/LIQUID2 (ፈሳሽ ጭነት).
-- ደ2, ፈ1 and ፈ2 are not legible in the scanned table: their descriptions are left
-- empty for the admin to fill in from the source document.
-- -------------------------------------------------------------------------------------
INSERT INTO licence_categories (jurisdiction_id, code, sort_order, is_default, active)
SELECT j.id, v.code, v.sort_order, v.is_default, TRUE
FROM jurisdictions j
CROSS JOIN (VALUES
    ('MOTO',    10,  FALSE),
    ('AUTO',    20,  TRUE),
    ('TAXI1',   30,  FALSE),
    ('TAXI2',   40,  FALSE),
    ('PUBLIC1', 50,  FALSE),
    ('PUBLIC2', 60,  FALSE),
    ('DRY1',    70,  FALSE),
    ('DRY2',    80,  FALSE),
    ('LIQUID1', 90,  FALSE),
    ('LIQUID2', 100, FALSE)
) AS v(code, sort_order, is_default)
WHERE j.code = 'ET';

INSERT INTO licence_category_translations (licence_category_id, language_id, name, description, status)
SELECT lc.id, l.id, v.name, v.description, 'published'
FROM (VALUES
    ('MOTO',    'ሞተር ሳይክል (ሞ)',      'ሞተር ሳይክል፣ ባለሁለት ወይም ባለሶስት እግር ተሽከርካሪ'),
    ('AUTO',    'አውቶሞቢል (አ)',       'እስከ 12 መቀመጫ ያለው ሞተር ተሽከርካሪ፣ ሞተር ከቀላል ተሳቢ ጋር ወይም ባለሶስት እግር ተሽከርካሪ'),
    ('TAXI1',   'ታክሲ 1 (ታ1)',        'በታክሲ አገልግሎት የተመዘገበ ባለሶስት እግር ሞተር ተሽከርካሪ'),
    ('TAXI2',   'ታክሲ 2 (ታ2)',        'ከሞተር ሳይክል በስተቀር እስከ 12 መቀመጫ ያለው በታክሲ አገልግሎት የተመዘገበ ሞተር ተሽከርካሪ'),
    ('PUBLIC1', 'ህዝብ ማመላለሻ 1 (ህ1)', 'እስከ 24 መቀመጫ ያለው የህዝብ ማመላለሻ ተሽከርካሪ'),
    ('PUBLIC2', 'ህዝብ ማመላለሻ 2 (ህ2)', 'ማንኛውም የህዝብ ማመላለሻ ተሽከርካሪ'),
    ('DRY1',    'ደረቅ ጭነት 1 (ደ1)',    'ጠቅላላ ክብደቱ እስከ 7,000 ኪሎ ግራም የሆነ የደረቅ ጭነት ማመላለሻ ተሽከርካሪ'),
    ('DRY2',    'ደረቅ ጭነት 2 (ደ2)',    NULL),
    ('LIQUID1', 'ፈሳሽ ጭነት 1 (ፈ1)',    NULL),
    ('LIQUID2', 'ፈሳሽ ጭነት 2 (ፈ2)',    NULL)
) AS v(code, name, description)
JOIN licence_categories lc ON lc.code = v.code
JOIN languages l ON l.code = 'am';

INSERT INTO licence_category_translations (licence_category_id, language_id, name, status)
SELECT lc.id, l.id, v.name, 'published'
FROM (VALUES
    ('MOTO', 'Motorcycle'), ('AUTO', 'Automobile'), ('TAXI1', 'Taxi 1'), ('TAXI2', 'Taxi 2'),
    ('PUBLIC1', 'Public transport 1'), ('PUBLIC2', 'Public transport 2'),
    ('DRY1', 'Dry cargo 1'), ('DRY2', 'Dry cargo 2'), ('LIQUID1', 'Liquid cargo 1'), ('LIQUID2', 'Liquid cargo 2')
) AS v(code, name)
JOIN licence_categories lc ON lc.code = v.code
JOIN languages l ON l.code = 'en';

-- -------------------------------------------------------------------------------------
-- System configuration (CONTRACT §3) + legacy keys still read by existing services
-- -------------------------------------------------------------------------------------
INSERT INTO system_config (jurisdiction_id, name, value)
SELECT j.id, v.name, v.value
FROM jurisdictions j
CROSS JOIN (VALUES
    ('question.max_options',         '4'),
    ('free.mock_tests',              '1'),
    ('lease.default_days',           '14'),
    ('lease.lifetime_days',          '60'),
    ('device.default_max',           '2'),
    ('TOP_N_LEADERBOARD_RANK',       '100'),
    ('TOTAL_MOCK_QUESTIONS',         '50'),
    ('PASSING_SCORE',                '37'),
    ('MOCK_TEST_TIME_LIMIT_MINUTES', '60')
) AS v(name, value)
WHERE j.code = 'ET';

-- Free tier: access comes from is_free topics/books; 1 free mock test
INSERT INTO free_usage_configs (jurisdiction_id, free_days, free_questions, free_mock_tests)
SELECT id, 0, 0, 1 FROM jurisdictions WHERE code = 'ET';

-- -------------------------------------------------------------------------------------
-- Subscription packages (ETB, amounts in santim). Placeholder prices: the admin edits them.
-- -------------------------------------------------------------------------------------
INSERT INTO subscription_packages (jurisdiction_id, code, amount_minor, currency, period, duration_months,
                                   is_active, sort_order, badge)
SELECT j.id, v.code, v.amount_minor, 'ETB', v.period, v.duration_months, TRUE, v.sort_order, v.badge
FROM jurisdictions j
CROSS JOIN (VALUES
    ('1_MONTH',  15000,  '1_MONTH',  1::SMALLINT,    10, NULL),
    ('6_MONTH',  60000,  '6_MONTH',  6::SMALLINT,    20, 'popular'),
    ('1_YEAR',   100000, '1_YEAR',   12::SMALLINT,   30, 'best_value'),
    ('LIFETIME', 200000, 'LIFETIME', NULL::SMALLINT, 40, NULL)
) AS v(code, amount_minor, period, duration_months, sort_order, badge)
WHERE j.code = 'ET';

INSERT INTO subscription_package_translations (subscription_package_id, language_id, name, description, status)
SELECT sp.id, l.id, v.name, v.description, 'published'
FROM (VALUES
    ('1_MONTH',  'የ1 ወር ጥቅል',    'ሁሉንም ትምህርቶች፣ ጥያቄዎች እና የሙከራ ፈተናዎች ለ1 ወር ይጠቀሙ'),
    ('6_MONTH',  'የ6 ወር ጥቅል',    'ሁሉንም ትምህርቶች፣ ጥያቄዎች እና የሙከራ ፈተናዎች ለ6 ወር ይጠቀሙ'),
    ('1_YEAR',   'የ1 ዓመት ጥቅል',   'ሁሉንም ትምህርቶች፣ ጥያቄዎች እና የሙከራ ፈተናዎች ለ1 ዓመት ይጠቀሙ'),
    ('LIFETIME', 'የዕድሜ ልክ ጥቅል', 'አንድ ጊዜ ይክፈሉ፣ ሁሉንም ይዘቶች ለዘለቄታው ይጠቀሙ')
) AS v(code, name, description)
JOIN subscription_packages sp ON sp.code = v.code
JOIN languages l ON l.code = 'am';

-- -------------------------------------------------------------------------------------
-- Payment methods. ArifPay is the only active online channel; Chapa stays inactive.
-- Manual transfer methods carry PLACEHOLDER receiver data and are inactive until an
-- admin enters the real account details and activates them.
-- -------------------------------------------------------------------------------------
INSERT INTO payment_methods (jurisdiction_id, code, display_name, payment_channel, provider_code, display_order,
                             is_active, payment_instructions, verification_params, expected_settlement_context,
                             supports_online_verification, supports_manual_review)
SELECT j.id, v.code, v.display_name, v.channel, v.provider_code, v.display_order, v.is_active,
       v.instructions, v.params::jsonb, v.settlement::jsonb, v.online_verify, v.manual_review
FROM jurisdictions j
CROSS JOIN (VALUES
    ('ARIFPAY', 'ArifPay (Telebirr, CBE Birr, ባንክ ካርድ)', 'ONLINE_PAYMENT', 'ARIFPAY', 0, TRUE,
        NULL, NULL, NULL, FALSE, FALSE),
    ('CHAPA', 'Chapa', 'ONLINE_PAYMENT', 'CHAPA', 9, FALSE,
        NULL, NULL, NULL, FALSE, FALSE),
    ('TELEBIRR', 'Telebirr', 'MANUAL_TRANSFER', NULL, 1, FALSE,
        '<p>ወደ ቴሌብር ቁጥር ACCOUNT_PLACEHOLDER (RECEIVER_NAME_PLACEHOLDER) ይላኩ።</p>',
        '[{"name":"reference_number","label":"Transaction reference","type":"string","required":true,"example":"TXN12345678","min_length":8,"max_length":64}]',
        '{"expected_receiver_name":"RECEIVER_NAME_PLACEHOLDER","expected_receiver_account":"ACCOUNT_PLACEHOLDER","expected_rail_code":"TELEBIRR"}',
        TRUE, TRUE),
    ('CBE_BANK_TRANSFER', 'CBE Bank Transfer', 'MANUAL_TRANSFER', NULL, 2, FALSE,
        '<p>ወደ ኢትዮጵያ ንግድ ባንክ ሂሳብ ቁጥር ACCOUNT_PLACEHOLDER (RECEIVER_NAME_PLACEHOLDER) ያስተላልፉ።</p>',
        '[{"name":"reference_number","label":"Transaction reference","type":"string","required":true,"example":"FT12345678","min_length":8,"max_length":64}]',
        '{"expected_receiver_name":"RECEIVER_NAME_PLACEHOLDER","expected_receiver_account":"ACCOUNT_PLACEHOLDER","expected_bank_code":"CBE","expected_rail_code":"BANK_TRANSFER"}',
        TRUE, TRUE),
    ('CBE_BIRR', 'CBE Birr', 'MANUAL_TRANSFER', NULL, 3, FALSE,
        '<p>በሲቢኢ ብር ወደ ACCOUNT_PLACEHOLDER (RECEIVER_NAME_PLACEHOLDER) ይላኩ።</p>',
        '[{"name":"reference_number","label":"Transaction reference","type":"string","required":true,"example":"TXN12345678","min_length":8,"max_length":64}]',
        '{"expected_receiver_name":"RECEIVER_NAME_PLACEHOLDER","expected_receiver_account":"ACCOUNT_PLACEHOLDER","expected_rail_code":"CBE_BIRR"}',
        TRUE, TRUE),
    ('MPESA', 'M-Pesa', 'MANUAL_TRANSFER', NULL, 4, FALSE,
        '<p>በኤም-ፔሳ ወደ ACCOUNT_PLACEHOLDER (RECEIVER_NAME_PLACEHOLDER) ይላኩ።</p>',
        '[{"name":"reference_number","label":"Transaction reference","type":"string","required":true,"example":"TXN12345678","min_length":8,"max_length":64}]',
        '{"expected_receiver_name":"RECEIVER_NAME_PLACEHOLDER","expected_receiver_account":"ACCOUNT_PLACEHOLDER","expected_rail_code":"MPESA"}',
        TRUE, TRUE)
) AS v(code, display_name, channel, provider_code, display_order, is_active, instructions, params, settlement,
       online_verify, manual_review)
WHERE j.code = 'ET';

-- -------------------------------------------------------------------------------------
-- Placeholder mock-test configuration per licence category (admin edits).
-- topic_weights {} = weight each level-1 topic by its eligible question count (CONTRACT §5).
-- -------------------------------------------------------------------------------------
INSERT INTO mock_test_configs (jurisdiction_id, licence_category_id, total_questions, duration_minutes, pass_mark,
                               topic_weights, avoid_recent_sessions, active)
SELECT lc.jurisdiction_id, lc.id, 50, 60, 37, '{}'::jsonb, 2, TRUE
FROM licence_categories lc;

-- -------------------------------------------------------------------------------------
-- Bootstrap admin (the legacy seed had one).
--   email:    admin@zeydrive.com
--   password: Admin@123   (BCrypt, strength 12)
-- CHANGE THIS PASSWORD immediately after the first login, and before any public deployment.
-- -------------------------------------------------------------------------------------
INSERT INTO users (email, password, full_name, auth_provider, role, email_verified)
VALUES ('admin@zeydrive.com', '$2a$12$33v6JXknL.nUOl/rM5AXHuH6ki5eqRcpJnuOnjoNlmbpawW4vhsZG',
        'Zey Drive Admin', 'email', 'admin', TRUE);

INSERT INTO user_jurisdictions (user_id, jurisdiction_id, is_active)
SELECT u.id, j.id, TRUE FROM users u, jurisdictions j
WHERE u.email = 'admin@zeydrive.com' AND j.code = 'ET';

-- -------------------------------------------------------------------------------------
-- source_hash for the seeded translation rows, so coverage does not report them as stale.
-- Same formula as TranslationService.hash(): sha256 of the Amharic row's fields (in API field
-- order, NULL -> '') joined with U+001F.
-- -------------------------------------------------------------------------------------
UPDATE licence_category_translations t
SET source_hash = encode(sha256(convert_to(coalesce(src.name, '') || chr(31) || coalesce(src.description, ''), 'UTF8')), 'hex')
FROM licence_category_translations src
WHERE src.licence_category_id = t.licence_category_id
  AND src.language_id = (SELECT id FROM languages WHERE code = 'am');

UPDATE subscription_package_translations t
SET source_hash = encode(sha256(convert_to(coalesce(src.name, '') || chr(31) || coalesce(src.description, '')
                                           || chr(31) || coalesce(src.features_md, ''), 'UTF8')), 'hex')
FROM subscription_package_translations src
WHERE src.subscription_package_id = t.subscription_package_id
  AND src.language_id = (SELECT id FROM languages WHERE code = 'am');
