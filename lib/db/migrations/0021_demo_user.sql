-- Add a demo user for the default login credentials
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "User" WHERE email = 'demo@demo.com') THEN
    INSERT INTO "User" (id, email, password)
    VALUES (
      '00000000-0000-0000-0000-000000000001',
      'demo@demo.com',
      '$2a$10$mStmkySXeRPshQsqaO546uzjX3QdRdPnIevPoI8G63GmHGO1n86ry'
    );
  END IF;
END
$$;
