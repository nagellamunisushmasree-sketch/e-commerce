import {
  BadRequestException,
  Injectable,
  Logger,
  //it is used to show the log message in terminal
  OnModuleDestroy,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import * as nodemailer from 'nodemailer';
import * as bcrypt from 'bcrypt';
import { randomInt, randomUUID } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { UserRole } from '../common/enums/user-role.enum';
import {
  SellerStatus,
  UserRole as PrismaUserRole,
} from '../generated/prisma/enums';
import { RequestOtpDto, VerifyOtpDto } from './dto/otp.dto';

const OTP_TTL_SECONDS = 300;
const MAX_OTP_ATTEMPTS = 5;
//in typescript we want to properties declare an object we use the type syntax
//To define the struture of a data
type OtpChallenge = {
  userId: number;
  username: string;
  role: PrismaUserRole;
  codeHash: string;
  attempts: number;
};

@Injectable()
export class OtpService implements OnModuleDestroy {
  private readonly logger = new Logger(OtpService.name);
  //Logger means a tool used to record and displays message about what is happening inside a application
  private readonly redis: Redis;
  //redis is in memory data and data store and retrieval data quickly
  private readonly transporter: nodemailer.Transporter;
  //Nodemailer means a library  used to send emails from backend applications.


  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private config: ConfigService,
  ) {
    this.redis = new Redis(
      this.config.get<string>('REDIS_URL') || 'redis://127.0.0.1:6379',
    );
    this.redis.on('ready', () => this.logger.log('Connected to Redis'));
    this.redis.on('error', (err) => this.logger.error(`Redis error: ${err.message}`));

    const port = Number(this.config.get<string>('SMTP_PORT') || 587);
    const smtpUser = this.config.get<string>('SMTP_USER');
    this.transporter = nodemailer.createTransport({
      //to create a email transporter configuration
      host: this.config.get<string>('SMTP_HOST'),
      //smtp is simple mail transfer protocol used to send email from one server to another server
      // because i used this smtp  to simple send email from my backend application to the user email address
      port,
      secure: port === 465,
      auth: smtpUser
      //the process of verfying the identity of a user or system
      //auth provides hte authentication  details
        ? { user: smtpUser, pass: this.config.get<string>('SMTP_PASS') }
        : undefined,
    });
  }

  onModuleDestroy() {
    this.redis.disconnect();
  }

  /** Step 1: check username/email + password, store a hashed OTP in Redis, email it. */
  async requestOtp(dto: RequestOtpDto) {
    const account = await this.findAccount(dto.identifier.trim(), dto.password);
    //findAccount is a private method that checks the username/email and password, and returns the account if valid.

    const code = randomInt(100000, 1000000).toString();
    const challengeId = randomUUID();
    const challenge: OtpChallenge = {
      userId: account.id,
      username: account.username,
      role: account.role,
      codeHash: await bcrypt.hash(code, 10),
      attempts: 0,
    };

    await this.redis.set(
      this.key(challengeId),
      JSON.stringify(challenge),
      'EX',
      OTP_TTL_SECONDS,
    );

    try {
      await this.sendOtpEmail(account.email!, code);
    } catch (error) {
      await this.redis.del(this.key(challengeId));
      this.logger.error(`Failed to send OTP email: ${(error as Error).message}`);
      throw new ServiceUnavailableException(
        'Could not send the OTP email. Please try again later.',
      );
    }

    return {
      challengeId,
      email: this.maskEmail(account.email!),
      expiresIn: OTP_TTL_SECONDS,
    };
  }

  /** Step 2: check the OTP from Redis and, if correct, create the login session. */
  async verifyOtp(dto: VerifyOtpDto) {
    const raw = await this.redis.get(this.key(dto.challengeId));
    if (!raw) {
      throw new UnauthorizedException('OTP expired. Please login again.');
    }

    const challenge = JSON.parse(raw) as OtpChallenge;

    if (challenge.attempts >= MAX_OTP_ATTEMPTS) {
      await this.redis.del(this.key(dto.challengeId));
      throw new UnauthorizedException('Too many wrong attempts. Please login again.');
    }

    const matches = await bcrypt.compare(dto.otp, challenge.codeHash);
    if (!matches) {
      challenge.attempts += 1;
      await this.redis.set(this.key(dto.challengeId), JSON.stringify(challenge), 'KEEPTTL');
      throw new UnauthorizedException('Invalid OTP');
    }

    await this.redis.del(this.key(dto.challengeId));

    await this.prisma.loginLog.create({
      data: { userId: challenge.userId, role: challenge.role },
    });

    const access_token = await this.jwtService.signAsync(
      { sub: challenge.userId, role: challenge.role },
      {
        secret: this.config.getOrThrow<string>('JWT_SECRET'),
        expiresIn: '1d',
      },
    );

    return {
      access_token,
      role: challenge.role,
      username: challenge.username,
    };
  }
//admin account to find
  private async findAccount(identifier: string, password: string) {
    const adminEmail = this.config.get<string>('ADMIN_EMAIL')?.trim();
    const isAdminIdentifier =
      identifier.toLowerCase() === 'admin' ||
      (!!adminEmail && identifier.toLowerCase() === adminEmail.toLowerCase());

    if (isAdminIdentifier) {
      if (!this.adminPassword || password !== this.adminPassword) {
        throw new UnauthorizedException('Invalid username or password');
      }
      if (!adminEmail) {
        throw new ServiceUnavailableException('ADMIN_EMAIL is not configured on the server');
      }

      const hashed = await bcrypt.hash(this.adminPassword, 10);
      const admin = await this.prisma.user.upsert({
        where: { username: 'admin' },
        create: {
          username: 'admin',
          password: hashed,
          role: UserRole.ADMIN,
          email: adminEmail,
        },
        update: { email: adminEmail },
      });

      if (admin.role !== UserRole.ADMIN) {
        throw new UnauthorizedException('Invalid username or password');
      }
      return admin;
    }

    const user = await this.prisma.user.findFirst({
      where: {
        OR: [{ username: identifier }, { email: identifier.toLowerCase() }],
      },
      include: {
        sellerProfile: {
          select: {
            status: true,
          },
        },
      },
    });

    if (!user) {
      throw new UnauthorizedException('Invalid username or password');
    }

    if (
      user.role === UserRole.SELLER &&
      user.sellerProfile?.status === SellerStatus.BLOCKED
    ) {
      const passwordMatch = await bcrypt.compare(password, user.password);
      if (!passwordMatch) {
        throw new UnauthorizedException('Invalid username or password');
      }

      throw new UnauthorizedException(
        'Your seller account has been blocked. Please contact the administrator for assistance.',
      );
    }

    if (
      user.role !== UserRole.CLIENT &&
      (user.role !== UserRole.SELLER ||
        user.sellerProfile?.status !== SellerStatus.APPROVED)
    ) {
      throw new UnauthorizedException('Invalid username or password');
    }

    const passwordMatch = await bcrypt.compare(password, user.password);
    if (!passwordMatch) {
      throw new UnauthorizedException('Invalid password');
    }

    if (!user.email) {
      throw new BadRequestException(
        'This account has no email address. Please register a new account with an email.',
      );
    }

    return user;
  }

  private async sendOtpEmail(to: string, code: string) {
    const from = this.config.get<string>('SMTP_FROM') || this.config.get<string>('SMTP_USER');

    if (!this.config.get<string>('SMTP_HOST')) {
      // Development fallback when SMTP is not configured: print the code to the server console.
      this.logger.warn(`SMTP_HOST not set. OTP for ${to}: ${code}`);
      return;
    }

    await this.transporter.sendMail({
      from,
      to,
      subject: 'Your login verification code',
      text: `Your verification code is ${code}. It expires in ${OTP_TTL_SECONDS / 60} minutes. If you did not try to log in, ignore this email.`,
      html: `<p>Your verification code is <strong style="font-size:20px;letter-spacing:4px">${code}</strong>.</p><p>It expires in ${OTP_TTL_SECONDS / 60} minutes. If you did not try to log in, ignore this email.</p>`,
    });
  }

  private get adminPassword(): string {
    return this.config.get<string>('ADMIN_PASSWORD') ?? '';
  }

  private key(challengeId: string) {
    return `otp:challenge:${challengeId}`;
  }

  private maskEmail(email: string) {
    const [name, domain] = email.split('@');
    const visible = name.slice(0, 2);
    return `${visible}${'*'.repeat(Math.max(name.length - 2, 1))}@${domain}`;
  }
}
