-- V18: Standardize farm brand name in English to 'Jharanai Farm'
UPDATE farms
SET name = 'Jharanai Farm'
WHERE id = 'a0000000-0000-0000-0000-000000000001'
   OR LOWER(name) LIKE '%jharanaai%';
