import { Test, TestingModule } from '@nestjs/testing';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { PrismaService } from './prisma.service.js';

describe('PrismaService (Unit Tests)', () => {
  let service: PrismaService;
  const originalEnv = { ...process.env };

  beforeEach(async () => {
    process.env.DB_HOST = 'localhost';
    process.env.DB_USER = 'root';
    process.env.DB_NAME = 'zapateria';
    process.env.DB_PORT = '3306';

    const module: TestingModule = await Test.createTestingModule({
      providers: [PrismaService],
    }).compile();

    service = module.get<PrismaService>(PrismaService);
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  it('debería estar definido el servicio de Prisma', () => {
    expect(service).toBeDefined();
  });

  it('debería fallar rápido al instanciarse si faltan variables críticas de entorno (DB_HOST, DB_USER, DB_NAME)', () => {
    delete process.env.DB_HOST;
    expect(() => new PrismaService()).toThrow(/Faltan variables de entorno críticas/);
  });

  it('debería instanciarse correctamente cuando DB_SSL es true', () => {
    process.env.DB_SSL = 'true';
    const sslService = new PrismaService();
    expect(sslService).toBeDefined();
  });

  it('debería ejecutar $connect al inicializarse el módulo (onModuleInit)', async () => {
    const spyConnect = vi.spyOn(service, '$connect').mockResolvedValue(undefined);

    await service.onModuleInit();

    expect(spyConnect).toHaveBeenCalledTimes(1);
  });

  it('debería ejecutar $disconnect al destruirse el módulo (onModuleDestroy)', async () => {
    const spyDisconnect = vi.spyOn(service, '$disconnect').mockResolvedValue(undefined);

    await service.onModuleDestroy();

    expect(spyDisconnect).toHaveBeenCalledTimes(1);
  });
});
