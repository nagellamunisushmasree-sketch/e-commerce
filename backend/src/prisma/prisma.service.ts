import {
  Injectable,
  OnModuleInit,
  OnModuleDestroy,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient } from '../generated/prisma/client.js';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  constructor(config: ConfigService) {
    const adapter = new PrismaMariaDb({
      host: config.getOrThrow<string>('DATABASE_HOST'),
      port: Number(config.getOrThrow<string>('DATABASE_PORT')),
      user: config.getOrThrow<string>('DATABASE_USER'),
      password: config.getOrThrow<string>('DATABASE_PASSWORD'),
      database: config.getOrThrow<string>('DATABASE_NAME'),
      connectionLimit: 5,
      // Local MySQL 8 uses caching_sha2_password, which needs the server's RSA
      // public key over a non-TLS connection. Safe for local dev only.
      allowPublicKeyRetrieval: true,
      //during the database authentication the mysql client want to get the server public-key
    });

    super({ adapter });
  }

  async onModuleInit() {
    //it will create a module intialized
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
