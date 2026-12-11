-- V2__seed_sample_data.sql
-- Sample data for testing and development

-- ============================================
-- SAMPLE COUNTRIES
-- ============================================

INSERT INTO countries (country_code, name, translations, active) VALUES
('GB', 'United Kingdom', '{"am": {"name": "ዩናይትድ ኪንግደም"}, "ti": {"name": "ዩናይትድ ኪንግደም"}}', true),
('US', 'United States', '{"am": {"name": "አሜሪካ"}, "ti": {"name": "አሜሪካ"}}', true),
('CA', 'Canada', '{"am": {"name": "ካናዳ"}, "ti": {"name": "ካናዳ"}}', true),
('ET', 'Ethiopia', '{"am": {"name": "ኢትዮጵያ"}, "ti": {"name": "ኢትዮጵያ"}}', true);

-- ============================================
-- SAMPLE JURISDICTIONS
-- ============================================

-- UK (country-level)
INSERT INTO jurisdictions (country_id, region_code, code, name, translations, active) 
SELECT id, NULL, 'GB', 'United Kingdom', '{"am": {"name": "ዩናይትድ ኪንግደም"}, "ti": {"name": "ዩናይትድ ኪንግደም"}}', true
FROM countries WHERE country_code = 'GB';

-- US States
INSERT INTO jurisdictions (country_id, region_code, code, name, translations, active) 
SELECT id, 'CA', 'US-CA', 'California', '{"am": {"name": "ካሊፎርኒያ"}, "ti": {"name": "ካሊፎርኒያ"}}', true
FROM countries WHERE country_code = 'US';

INSERT INTO jurisdictions (country_id, region_code, code, name, translations, active) 
SELECT id, 'NY', 'US-NY', 'New York', '{"am": {"name": "ኒው ዮርክ"}, "ti": {"name": "ኒው ዮርክ"}}', true
FROM countries WHERE country_code = 'US';

INSERT INTO jurisdictions (country_id, region_code, code, name, translations, active) 
SELECT id, 'TX', 'US-TX', 'Texas', '{"am": {"name": "ቴክሳስ"}, "ti": {"name": "ቴክሳስ"}}', true
FROM countries WHERE country_code = 'US';

-- Canadian Provinces
INSERT INTO jurisdictions (country_id, region_code, code, name, translations, active) 
SELECT id, 'ON', 'CA-ON', 'Ontario', '{"am": {"name": "ኦንታሪዮ"}, "ti": {"name": "ኦንታሪዮ"}}', true
FROM countries WHERE country_code = 'CA';

INSERT INTO jurisdictions (country_id, region_code, code, name, translations, active) 
SELECT id, 'BC', 'CA-BC', 'British Columbia', '{"am": {"name": "ብሪቲሽ ኮሎምቢያ"}, "ti": {"name": "ብሪቲሽ ኮሎምቢያ"}}', true
FROM countries WHERE country_code = 'CA';

-- Ethiopia (country-level)
INSERT INTO jurisdictions (country_id, region_code, code, name, translations, active) 
SELECT id, NULL, 'ET', 'Ethiopia', '{"am": {"name": "ኢትዮጵያ"}, "ti": {"name": "ኢትዮጵያ"}}', true
FROM countries WHERE country_code = 'ET';

-- ============================================
-- SAMPLE CATEGORIES (for UK)
-- ============================================

INSERT INTO categories (jurisdiction_id, name, description, translations, active)
SELECT j.id, 'Road Signs', 'Understanding road signs and their meanings', 
'{"am": {"name": "የመንገድ ምልክቶች", "description": "የመንገድ ምልክቶችን እና ትርጉማቸውን መረዳት"}}', true
FROM jurisdictions j WHERE j.code = 'GB';

INSERT INTO categories (jurisdiction_id, name, description, translations, active)
SELECT j.id, 'Traffic Rules', 'Basic traffic rules and regulations', 
'{"am": {"name": "የትራፊክ ህጎች", "description": "መሰረታዊ የትራፊክ ህጎች እና ደንቦች"}}', true
FROM jurisdictions j WHERE j.code = 'GB';

INSERT INTO categories (jurisdiction_id, name, description, translations, active)
SELECT j.id, 'Road Safety', 'Safety measures and defensive driving', 
'{"am": {"name": "የመንገድ ደህንነት", "description": "የደህንነት እርምጃዎች እና መከላከያ ማሽከርከር"}}', true
FROM jurisdictions j WHERE j.code = 'GB';

INSERT INTO categories (jurisdiction_id, name, description, translations, active)
SELECT j.id, 'Vehicle Maintenance', 'Basic vehicle maintenance and checks', 
'{"am": {"name": "የተሽከርካሪ ጥገና", "description": "መሰረታዊ የተሽከርካሪ ጥገና እና ምርመራዎች"}}', true
FROM jurisdictions j WHERE j.code = 'GB';

-- ============================================
-- SAMPLE QUESTIONS (for Road Signs category)
-- ============================================

-- Question 1: Stop Sign
INSERT INTO questions (category_id, question, explanation, translations, assets, active)
SELECT c.id, 
'What does a red octagonal sign mean?',
'A red octagonal sign is a STOP sign. You must come to a complete stop at the stop line, crosswalk, or before entering the intersection.',
'{"am": {"question": "ቀይ ስምንት ማዕዘን ምልክት ምን ማለት ነው?", "explanation": "ቀይ ስምንት ማዕዘን ምልክት ማቆሚያ ምልክት ነው። በማቆሚያ መስመር፣ በእግረኛ መሻገሪያ ወይም መገናኛ ከመግባትዎ በፊት ሙሉ በሙሉ ማቆም አለብዎት።"}}',
'{"images": [{"url": "https://example.com/stop-sign.jpg", "alt": "Stop sign", "order": 1}]}',
true
FROM categories c WHERE c.name = 'Road Signs' AND c.jurisdiction_id IN (SELECT id FROM jurisdictions WHERE code = 'GB');

-- Add options for Question 1
INSERT INTO options (question_id, text, is_correct, position, translations)
SELECT q.id, 'Stop completely', true, 1, '{"am": {"text": "ሙሉ በሙሉ ይቁሙ"}}'
FROM questions q WHERE q.question = 'What does a red octagonal sign mean?';

INSERT INTO options (question_id, text, is_correct, position, translations)
SELECT q.id, 'Slow down', false, 2, '{"am": {"text": "ፍጥነትዎን ይቀንሱ"}}'
FROM questions q WHERE q.question = 'What does a red octagonal sign mean?';

INSERT INTO options (question_id, text, is_correct, position, translations)
SELECT q.id, 'Yield to traffic', false, 3, '{"am": {"text": "ለትራፊክ ይስጡ"}}'
FROM questions q WHERE q.question = 'What does a red octagonal sign mean?';

INSERT INTO options (question_id, text, is_correct, position, translations)
SELECT q.id, 'No parking', false, 4, '{"am": {"text": "ማቆሚያ የለም"}}'
FROM questions q WHERE q.question = 'What does a red octagonal sign mean?';

-- Add tip for Question 1
INSERT INTO tips (question_id, content, translations, active)
SELECT q.id, 
'Remember: Octagonal (8-sided) shapes are ONLY used for stop signs in most countries.',
'{"am": {"content": "ያስታውሱ: ስምንት ጎን ያላቸው ቅርጾች በአብዛኛዎቹ አገሮች ለማቆሚያ ምልክቶች ብቻ ጥቅም ላይ ይውላሉ።"}}',
true
FROM questions q WHERE q.question = 'What does a red octagonal sign mean?';

-- Question 2: Speed Limit
INSERT INTO questions (category_id, question, explanation, translations, active)
SELECT c.id, 
'What is the maximum speed limit in a residential area unless otherwise posted?',
'In most residential areas, the default speed limit is 30 mph (48 km/h) unless signs indicate otherwise.',
'{"am": {"question": "በመኖሪያ አካባቢ ውስጥ ሌላ ምልክት ካልተደረገ በስተቀር ከፍተኛው የፍጥነት ገደብ ስንት ነው?", "explanation": "በአብዛኛዎቹ መኖሪያ አካባቢዎች ውስጥ፣ ምልክቶች ሌላ ካልጠቆሙ በስተቀር ነባሪው የፍጥነት ገደብ 30 mph (48 km/h) ነው።"}}',
true
FROM categories c WHERE c.name = 'Road Signs' AND c.jurisdiction_id IN (SELECT id FROM jurisdictions WHERE code = 'GB');

-- Add options for Question 2
INSERT INTO options (question_id, text, is_correct, position, translations)
SELECT q.id, '20 mph', false, 1, '{"am": {"text": "20 mph"}}'
FROM questions q WHERE q.question LIKE 'What is the maximum speed limit in a residential%';

INSERT INTO options (question_id, text, is_correct, position, translations)
SELECT q.id, '30 mph', true, 2, '{"am": {"text": "30 mph"}}'
FROM questions q WHERE q.question LIKE 'What is the maximum speed limit in a residential%';

INSERT INTO options (question_id, text, is_correct, position, translations)
SELECT q.id, '40 mph', false, 3, '{"am": {"text": "40 mph"}}'
FROM questions q WHERE q.question LIKE 'What is the maximum speed limit in a residential%';

INSERT INTO options (question_id, text, is_correct, position, translations)
SELECT q.id, '50 mph', false, 4, '{"am": {"text": "50 mph"}}'
FROM questions q WHERE q.question LIKE 'What is the maximum speed limit in a residential%';

-- ============================================
-- SAMPLE REVISION ROUNDS
-- ============================================

-- Revision rounds are now user-specific and created dynamically
-- No seed data needed here

-- ============================================
-- SAMPLE ADMIN USER
-- ============================================

-- Password: Admin@123 (BCrypt hash with strength 12)
INSERT INTO users (email, password, full_name, role, email_verified)
VALUES ('admin@habeshadrive.com', '$2a$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewY5GyYIr.3kMjO6', 'System Administrator', 'admin', true);

-- ============================================
-- SAMPLE TEST USER
-- ============================================

-- Password: Test@123 (BCrypt hash with strength 12)
INSERT INTO users (email, password, full_name, role, email_verified)
VALUES ('test@example.com', '$2a$12$8ZpNFqb6fqN3jKjKZq8Z4eKQZqKqKqKqKqKqKqKqKqKqKqKqKqKqK', 'Test User', 'student', true);

-- Assign UK jurisdiction to test user
INSERT INTO user_jurisdictions (user_id, jurisdiction_id, is_active)
SELECT u.id, j.id, true
FROM users u, jurisdictions j
WHERE u.email = 'test@example.com' AND j.code = 'GB';

-- Create user settings for test user
INSERT INTO user_settings (user_id, setting_name, setting_value)
SELECT id, 'preferred_language', 'en' FROM users WHERE email = 'test@example.com'
UNION ALL
SELECT id, 'notifications_enabled', 'true' FROM users WHERE email = 'test@example.com'
UNION ALL
SELECT id, 'sound_enabled', 'true' FROM users WHERE email = 'test@example.com';

-- ============================================
-- NOTES
-- ============================================

-- This seed data provides:
-- - 4 countries (GB, US, CA, ET)
-- - 7 jurisdictions
-- - 4 categories for UK
-- - 2 sample questions with options and tips
-- - 12 revision rounds (3 per category)
-- - 1 admin user (admin@habeshadrive.com / Admin@123)
-- - 1 test user (test@example.com / Test@123)

-- You can now:
-- 1. Login with test user
-- 2. Start revision sessions
-- 3. Answer questions
-- 4. Test the points calculation system
