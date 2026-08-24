process.env.DATABASE_URL ??= 'postgresql://pulse:pulse@127.0.0.1:5432/pulse_unit?schema=public'
process.env.JWT_SECRET ??= 'unit-test-secret-with-more-than-32-characters'
process.env.PUBLIC_WEB_URL ??= 'http://localhost:4173'
process.env.FRONTEND_ORIGIN ??= 'http://localhost:4173'
