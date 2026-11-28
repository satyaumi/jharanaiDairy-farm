-- V17: Update Owner, Management, and Worker account emails, roles, and credentials

-- 1. Owner account: satyamlkinf@gmail.com / Testowner@123
UPDATE users
SET email = 'satyamlkinf@gmail.com',
    role = 'OWNER',
    password_hash = '$2a$10$rO/P.Y6jrnEgY9kcK1lspuKNZSNTN1qbVWq0jCw/azX6WHvDjGM8O',
    active = TRUE,
    verified = TRUE
WHERE id = 'b0000000-0000-0000-0000-000000000001'
   OR LOWER(email) = 'satyamlkinf@gmail.com';

-- 2. Management account: lorensatya8@gmail.com / TestManagement@123
UPDATE users
SET email = 'lorensatya8@gmail.com',
    role = 'MANAGER',
    password_hash = '$2a$10$gSzUxjNJpmzhcFUPTRQP7.KDoh9RRR5OggN8yLvwx2xRm/mdN/Lc.',
    active = TRUE,
    verified = TRUE
WHERE id = 'b0000000-0000-0000-0000-000000000002'
   OR LOWER(email) = 'lorensatya8@gmail.com';

-- 3. Worker account: satyamlkinformation@gmail.com / Testworker@123
UPDATE users
SET email = 'satyamlkinformation@gmail.com',
    role = 'WORKER',
    password_hash = '$2a$10$2Z/MOZ7Nw5OmbMgIvF6yP.oQH5N6C03HB.9/6cmc2IEZetra6uQFO',
    active = TRUE,
    verified = TRUE
WHERE id = 'b0000000-0000-0000-0000-000000000003'
   OR LOWER(email) = 'satyamlkinformation@gmail.com';
