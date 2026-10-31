import { Test, TestingModule } from '@nestjs/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { PrismaService } from './prisma.service.js';

describe('PrismaService (Unit Tests)', () => {
  let service: PrismaService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [PrismaService],
    }).compile();

    service = module.get<PrismaService>(PrismaService);
  });

  it('debería estar definido el servicio de Prisma', () => {
    expect(service).toBeDefined();
  });

  it('debería ejecutar $connect al inicializarse el módulo (onModuleInit)', async () => {
    // 1. ARRANGE
    const spyConnect = vi.spyOn(service, '$connect').mockResolvedValue(undefined);

    // 2. ACT
    await service.onModuleInit();

    // 3. ASSERT
    expect(spyConnect).toHaveBeenCalledTimes(1);
  });

  it('debería ejecutar $disconnect al destruirse el módulo (onModuleDestroy)', async () => {
    // 1. ARRANGE
    const spyDisconnect = vi.spyOn(service, '$disconnect').mockResolvedValue(undefined);

    // 2. ACT
    await service.onModuleDestroy();

    // 3. ASSERT
    expect(spyDisconnect).toHaveBeenCalledTimes(1);
  });
});
