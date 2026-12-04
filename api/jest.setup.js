process.env.DATABASE_URL ??= 'postgres://postgres:postgres@localhost:5433/todo_test';
process.env.PORT = '3000';
process.env.JWT_SECRET = 'test-secret-evu3-seguridad-al-menos-32-caracteres';
process.env.JWT_EXPIRES_IN = '7d';
process.env.CORS_ORIGIN ??= 'http://localhost:8081';
