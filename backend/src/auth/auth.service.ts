
import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { UserRole } from '../common/enums/user-role.enum';
import {
  SellerStatus,
  UserRole as PrismaUserRole,
} from '../generated/prisma/enums';
import { LoginDto } from './dto/login.dto';
import { ClientRegisterDto } from './dto/client-register.dto';
import * as bcrypt from 'bcrypt';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private config: ConfigService,
  ) {}

  private get adminEmail(): string {
    return (this.config.get<string>('ADMIN_EMAIL') ?? '').trim().toLowerCase();
  }

  private get adminPassword(): string {
    return this.config.get<string>('ADMIN_PASSWORD') ?? '';
  }

  async login(dto: LoginDto) {
    if (dto.username.toLowerCase() === this.adminEmail) {
      return this.adminLogin(dto);
    }

    return this.clientLogin(dto);
  }

  async register(dto: ClientRegisterDto) {
    if (dto.username.toLowerCase() === this.adminEmail) {
      throw new ConflictException('Username is reserved');
    }

    const existingUser = await this.prisma.user.findUnique({
      where: { username: dto.username },
    });

    if (existingUser) {
      throw new ConflictException('Username already exists');
    }

    const email = dto.email.trim().toLowerCase();
    const existingEmail = await this.prisma.user.findUnique({
      where: { email },
    });

    if (existingEmail) {
      throw new ConflictException('Email already registered');
    }

    const hashedPassword = await bcrypt.hash(dto.password, 10);

    const user = await this.prisma.user.create({
      data: {
        username: dto.username,
        email,
        password: hashedPassword,
        role: UserRole.CLIENT,
      },
    });

    return {
      message: 'Client registered successfully',
      user: {
        id: user.id,
        username: user.username,
        role: user.role,
      },
    };
  }

  async adminLogin(dto: LoginDto) {
    if (!this.adminEmail || !this.adminPassword) {
      throw new ServiceUnavailableException('ADMIN_EMAIL and ADMIN_PASSWORD must be set on the server');
    }

    if (dto.username !== this.adminEmail || dto.password !== this.adminPassword) {
      throw new UnauthorizedException('Invalid username or password');
    }

    const password = await bcrypt.hash(this.adminPassword, 10);
    const user = await this.prisma.user.upsert({
      where: { username: this.adminEmail },
      create: {
        username: this.adminEmail,
        password,
        role: UserRole.ADMIN,
      },
      update: {},
    });

    if (user.role !== UserRole.ADMIN) {
      throw new UnauthorizedException('Invalid username or password');
    }

    return this.createSession(user);
  }

  async clientLogin(dto: LoginDto) {
    if (dto.username.toLowerCase() === this.adminEmail) {
      throw new UnauthorizedException('Invalid username or password');
    }

    const user = await this.prisma.user.findUnique({
      where: { username: dto.username },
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
    const passwordMatch = await bcrypt.compare(dto.password, user.password);
    if (!passwordMatch) {
      throw new UnauthorizedException('Invalid username or password');
    }
    if (user.role === UserRole.SELLER) {
      if (user.sellerProfile?.status === SellerStatus.BLOCKED) {
        throw new UnauthorizedException('Your seller account has been blocked. Please contact the administrator for assistance.');
      }
      if (user.sellerProfile?.status !== SellerStatus.APPROVED) {
        throw new UnauthorizedException('Your seller account is not approved yet.');
      }
    } else if (user.role !== UserRole.CLIENT) {
      throw new UnauthorizedException('Invalid username or password');
    }

    return this.createSession(user);
  }

  private async createSession(user: {
    id: number;
    username: string;
    role: PrismaUserRole;
  }) {
    await this.prisma.loginLog.create({
      data: {
        userId: user.id,
        role: user.role,
      },
    });

    const access_token = await this.jwtService.signAsync(
      {
        sub: user.id,
        role: user.role,
      },
      {
        secret: this.config.getOrThrow<string>('JWT_SECRET'),
        expiresIn: '1d',
      },
    );

    return {
      access_token,
      role: user.role,
      username: user.username,
    };
  }
}
