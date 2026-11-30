// Prisma Client - Conexión a PostgreSQL (Neon)
const { PrismaClient } = require('@prisma/client');

const prismaClientSingleton = () => {
  // Usar POSTGRES_PRISMA_URL (Vercel/Neon) o DATABASE_URL como fallback
  const databaseUrl = process.env.POSTGRES_PRISMA_URL || process.env.DATABASE_URL;
  
  if (!databaseUrl) {
    console.error('❌ ERROR: No hay URL de base de datos configurada');
    console.error('   Configura POSTGRES_PRISMA_URL o DATABASE_URL');
    throw new Error('URL de base de datos no configurada');
  }

  // Si usamos POSTGRES_PRISMA_URL, establecer DATABASE_URL para Prisma
  if (process.env.POSTGRES_PRISMA_URL && !process.env.DATABASE_URL) {
    process.env.DATABASE_URL = process.env.POSTGRES_PRISMA_URL;
  }

  // Las consultas SQL solo se registran si se pide explícitamente (PRISMA_LOG_QUERIES=true):
  // generan mucho ruido y muestran datos de clientes en los registros.
  return new PrismaClient({
    log: process.env.PRISMA_LOG_QUERIES === 'true' ? ['query', 'error', 'warn', 'info'] : ['error', 'warn'],
    errorFormat: 'pretty',
  });
};

const globalForPrisma = global;
const prisma = globalForPrisma.prisma ?? prismaClientSingleton();

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

// Verificar conexión al iniciar
prisma.$connect()
  .then(() => {
    console.log('✅ Prisma conectado exitosamente a la base de datos');
  })
  .catch((error) => {
    console.error('❌ Error al conectar Prisma:', error);
  });

module.exports = prisma;
