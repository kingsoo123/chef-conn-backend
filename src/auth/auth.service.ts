import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { createHash, randomBytes, randomInt, randomUUID } from 'node:crypto';
import { DataSource, IsNull, MoreThan, Repository } from 'typeorm';
import { ActivityService } from '../activity/activity.service';
import { Subscription } from '../billing/subscription.entity';
import { ChefProfile } from '../chefs/chef-profile.entity';
import { buildUniqueChefSlug } from '../chefs/slug.util';
import { isSupabaseAuthConfigured } from '../config/supabase.config';
import { SupabaseService } from '../supabase/supabase.service';
import { User } from '../users/user.entity';
import { ChefSignInDto } from './dto/chef-signin.dto';
import { ChefSignOutDto } from './dto/chef-signout.dto';
import { ChefSignupDto } from './dto/chef-signup.dto';
import { ChefUpdateProfileRequestDto } from './dto/chef-update-profile.dto';
import { HostSignupDto } from './dto/host-signup.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { createLocalAccessToken } from './local-token.service';
import { PasswordResetToken } from './password-reset-token.entity';
import { EmailVerificationOtp } from './email-verification-otp.entity';
import { VerifyEmailOtpDto } from './dto/verify-email-otp.dto';
import { ResendEmailOtpDto } from './dto/resend-email-otp.dto';
import { EmailService } from '../mail/email.service';

const RESET_TOKEN_TTL_MS = 60 * 60 * 1000;
const EMAIL_OTP_TTL_MS = 15 * 60 * 1000;

const ADMIN_EMAIL = 'hello@zenithinnovation.com.ng';

@Injectable()
export class AuthService {
  constructor(
    @Optional()
    @Inject(SupabaseService)
    private readonly supabaseService: SupabaseService | null,
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
    @InjectRepository(ChefProfile)
    private readonly chefProfilesRepository: Repository<ChefProfile>,
    @InjectRepository(PasswordResetToken)
    private readonly resetTokensRepository: Repository<PasswordResetToken>,
    @InjectRepository(EmailVerificationOtp)
    private readonly emailOtpsRepository: Repository<EmailVerificationOtp>,
    private readonly emailService: EmailService,
    @InjectRepository(Subscription)
    private readonly subscriptionsRepository: Repository<Subscription>,
    private readonly dataSource: DataSource,
    @Optional()
    private readonly activityService: ActivityService | null,
  ) {}

  async chefSignup(dto: ChefSignupDto) {
    if (dto.account.password !== dto.confirmPassword) {
      throw new BadRequestException('Passwords do not match');
    }

    if (isSupabaseAuthConfigured() && this.supabaseService) {
      return this.supabaseChefSignup(dto);
    }

    return this.localChefSignup(dto);
  }

  async chefSignIn(dto: ChefSignInDto) {
    const email = dto.email.trim().toLowerCase();

    if (isSupabaseAuthConfigured() && this.supabaseService) {
      return this.supabaseChefSignIn(email, dto.password);
    }

    return this.localChefSignIn(email, dto.password);
  }

  async chefSignOut(userId: string, _dto?: ChefSignOutDto) {
    if (isSupabaseAuthConfigured() && this.supabaseService) {
      try {
        await this.supabaseService.revokeUserSessions(userId);
      } catch {
        // Cookie clearing on the client is the primary sign-out path.
        // Supabase revocation is best-effort when service role is configured.
      }
    }

    return { success: true };
  }

  async getCurrentChef(userId: string) {
    const user = await this.usersRepository.findOne({ where: { id: userId } });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const chefProfile = await this.chefProfilesRepository.findOne({
      where: { userId },
    });

    if (!chefProfile) {
      throw new NotFoundException('Chef profile not found');
    }

    return {
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        phone: user.phone,
      },
      chefProfile: {
        id: chefProfile.id,
        displayName: chefProfile.displayName,
        bio: chefProfile.bio,
        experience: chefProfile.experience,
        specialties: chefProfile.specialties,
        services: chefProfile.services,
        areas: chefProfile.areas,
        status: chefProfile.status,
        createdAt: chefProfile.createdAt,
      },
    };
  }

  async getSession(userId: string) {
    const user = await this.usersRepository.findOne({ where: { id: userId } });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return {
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
      },
    };
  }

  async hostSignup(dto: HostSignupDto) {
    if (!dto.agreedToTerms) {
      throw new BadRequestException('You must agree to the terms');
    }

    if (dto.password !== dto.confirmPassword) {
      throw new BadRequestException('Passwords do not match');
    }

    if (isSupabaseAuthConfigured()) {
      throw new BadRequestException('Host signup is not available in this environment yet');
    }

    return this.localHostSignup(dto);
  }

  async hostSignIn(dto: ChefSignInDto) {
    if (isSupabaseAuthConfigured()) {
      throw new BadRequestException('Host sign in is not available in this environment yet');
    }

    return this.localHostSignIn(dto.email.trim().toLowerCase(), dto.password);
  }

  async adminSignIn(dto: ChefSignInDto) {
    const email = dto.email.trim().toLowerCase();

    if (email !== ADMIN_EMAIL) {
      throw new ForbiddenException('This admin console is restricted to the authorized operator');
    }

    if (isSupabaseAuthConfigured() && this.supabaseService) {
      throw new BadRequestException(
        'Admin sign-in uses local credentials. Disable Supabase auth for local admin access, or seed the admin user in Supabase.',
      );
    }

    return this.localAdminSignIn(email, dto.password);
  }

  async requestPasswordReset(rawEmail: string) {
    const email = rawEmail.trim().toLowerCase();
    const generic = {
      message:
        'If an account exists for that email, you can reset the password now.',
    };

    const user = await this.usersRepository.findOne({ where: { email } });

    if (!user || user.role === 'admin') {
      return generic;
    }

    const token = randomBytes(32).toString('hex');
    const tokenHash = hashResetToken(token);
    const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);

    await this.resetTokensRepository.update(
      { userId: user.id, usedAt: IsNull() },
      { usedAt: new Date() },
    );

    await this.resetTokensRepository.save(
      this.resetTokensRepository.create({
        userId: user.id,
        tokenHash,
        expiresAt,
        usedAt: null,
      }),
    );

    await this.recordAuthActivity({
      type: 'password_reset_requested',
      source: 'web',
      user,
      title: 'Password reset requested',
      summary: `${user.email} requested a password reset`,
    });

    const frontendUrl = (
      process.env.FRONTEND_URL ??
      process.env.NEXT_PUBLIC_APP_URL ??
      'http://localhost:3000'
    ).replace(/\/$/, '');

    if (process.env.NODE_ENV === 'production') {
      return generic;
    }

    return {
      ...generic,
      resetUrl: `${frontendUrl}/reset-password?token=${token}`,
    };
  }

  async verifyEmailOtp(dto: VerifyEmailOtpDto) {
    if (isSupabaseAuthConfigured()) {
      throw new BadRequestException(
        'Email verification is not required in this environment',
      );
    }

    const email = dto.email.trim().toLowerCase();
    const user = await this.usersRepository.findOne({ where: { email } });

    if (!user) {
      throw new BadRequestException('Invalid verification code');
    }

    if (user.emailVerifiedAt) {
      return this.createSessionAfterVerification(user);
    }

    const codeHash = hashOtpCode(dto.code.trim());
    const otp = await this.emailOtpsRepository.findOne({
      where: {
        userId: user.id,
        codeHash,
        usedAt: IsNull(),
        expiresAt: MoreThan(new Date()),
      },
    });

    if (!otp) {
      throw new BadRequestException('Invalid or expired verification code');
    }

    otp.usedAt = new Date();
    user.emailVerifiedAt = new Date();

    await this.dataSource.transaction(async (manager) => {
      await manager.save(otp);
      await manager.save(user);
    });

    await this.recordAuthActivity({
      type: 'user_signed_up',
      source: 'web',
      user,
      title: 'Email verified',
      summary: `${user.email} verified their email`,
    });

    return this.createSessionAfterVerification(user);
  }

  async resendEmailOtp(dto: ResendEmailOtpDto) {
    if (isSupabaseAuthConfigured()) {
      throw new BadRequestException(
        'Email verification is not required in this environment',
      );
    }

    const email = dto.email.trim().toLowerCase();
    const user = await this.usersRepository.findOne({ where: { email } });

    const generic = {
      message: 'If that account needs verification, a new code has been sent.',
    };

    if (!user || user.emailVerifiedAt) {
      return generic;
    }

    const devPayload = await this.issueEmailVerificationOtp(user);

    return {
      ...generic,
      ...devPayload,
    };
  }

  async resetPasswordWithToken(dto: ResetPasswordDto) {
    if (dto.password !== dto.confirmPassword) {
      throw new BadRequestException('Passwords do not match');
    }

    const tokenHash = hashResetToken(dto.token.trim());
    const record = await this.resetTokensRepository.findOne({
      where: {
        tokenHash,
        usedAt: IsNull(),
        expiresAt: MoreThan(new Date()),
      },
    });

    if (!record) {
      throw new BadRequestException('This reset link is invalid or has expired');
    }

    const user = await this.setPasswordForUser(record.userId, dto.password);
    record.usedAt = new Date();
    await this.resetTokensRepository.save(record);

    await this.recordAuthActivity({
      type: 'password_reset',
      source: 'web',
      user,
      title: 'Password reset',
      summary: `${user.email} set a new password`,
    });

    return {
      reset: true,
      role: user.role,
      signInPath: user.role === 'chef' ? '/chef/sign-in' : '/sign-in',
    };
  }

  async setPasswordForUser(userId: string, password: string) {
    const user = await this.usersRepository.findOne({ where: { id: userId } });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const passwordHash = await bcrypt.hash(password, 12);
    await this.usersRepository.update({ id: user.id }, { passwordHash });

    await this.resetTokensRepository.update(
      { userId: user.id, usedAt: IsNull() },
      { usedAt: new Date() },
    );

    return user;
  }

  async updateChefProfile(userId: string, dto: ChefUpdateProfileRequestDto) {
    const user = await this.usersRepository.findOne({ where: { id: userId } });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const chefProfile = await this.chefProfilesRepository.findOne({
      where: { userId },
    });

    if (!chefProfile) {
      throw new NotFoundException('Chef profile not found');
    }

    const nextAccount = {
      firstName: dto.account.firstName.trim(),
      lastName: dto.account.lastName.trim(),
      phone: dto.account.phone.trim(),
    };

    const nextProfile = {
      displayName: dto.profile.displayName.trim(),
      bio: dto.profile.bio.trim(),
      experience: dto.profile.experience,
      specialties: dto.profile.specialties,
      services: dto.profile.services,
      areas: dto.profile.areas,
    };

    const publicProfileChanged =
      chefProfile.displayName !== nextProfile.displayName ||
      chefProfile.bio !== nextProfile.bio ||
      chefProfile.experience !== nextProfile.experience ||
      !this.arraysEqual(chefProfile.specialties, nextProfile.specialties) ||
      !this.arraysEqual(chefProfile.services, nextProfile.services) ||
      !this.arraysEqual(chefProfile.areas, nextProfile.areas);

    user.firstName = nextAccount.firstName;
    user.lastName = nextAccount.lastName;
    user.phone = nextAccount.phone;

    chefProfile.displayName = nextProfile.displayName;
    chefProfile.bio = nextProfile.bio;
    chefProfile.experience = nextProfile.experience;
    chefProfile.specialties = nextProfile.specialties;
    chefProfile.services = nextProfile.services;
    chefProfile.areas = nextProfile.areas;

    if (
      publicProfileChanged &&
      (chefProfile.status === 'approved' || chefProfile.status === 'rejected')
    ) {
      chefProfile.status = 'pending_review';
    }

    await this.dataSource.transaction(async (manager) => {
      await manager.save(user);
      await manager.save(chefProfile);
    });

    return this.getCurrentChef(userId);
  }

  private arraysEqual(left: string[], right: string[]) {
    if (left.length !== right.length) {
      return false;
    }

    const sortedLeft = [...left].sort();
    const sortedRight = [...right].sort();

    return sortedLeft.every((value, index) => value === sortedRight[index]);
  }

  private formatHostAuthResponse(
    user: User,
    session: {
      accessToken: string;
      refreshToken: string | null;
      expiresIn: number;
    },
  ) {
    return {
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
      },
      session,
    };
  }

  private formatAuthResponse(user: User, chefProfile: ChefProfile, session: {
    accessToken: string;
    refreshToken: string | null;
    expiresIn: number;
  } | null) {
    return {
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
      },
      chefProfile: {
        id: chefProfile.id,
        displayName: chefProfile.displayName,
        status: chefProfile.status,
      },
      session,
    };
  }

  private async localChefSignIn(email: string, password: string) {
    const user = await this.usersRepository
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.email = :email', { email })
      .getOne();

    if (!user?.passwordHash) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const passwordMatches = await bcrypt.compare(password, user.passwordHash);

    if (!passwordMatches) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const chefProfile = await this.chefProfilesRepository.findOne({
      where: { userId: user.id },
    });

    if (!chefProfile) {
      throw new NotFoundException('Chef profile not found');
    }

    this.assertEmailVerified(user);

    await this.assertActiveSubscription(user);

    const { accessToken, expiresIn } = createLocalAccessToken({
      sub: user.id,
      email: user.email,
      role: user.role,
    });

    await this.recordAuthActivity({
      type: 'user_signed_in',
      source: 'web',
      user,
      title: 'Chef signed in',
      summary: `${user.email} signed in on web`,
    });

    return this.formatAuthResponse(user, chefProfile, {
      accessToken,
      refreshToken: null,
      expiresIn,
    });
  }

  private async localHostSignup(dto: HostSignupDto) {
    const email = dto.email.trim().toLowerCase();
    const existingUser = await this.usersRepository.findOne({ where: { email } });

    if (existingUser) {
      throw new ConflictException('An account with this email already exists');
    }

    const userId = randomUUID();
    const passwordHash = await bcrypt.hash(dto.password, 12);

    const user = this.usersRepository.create({
      id: userId,
      email,
      firstName: dto.firstName.trim(),
      lastName: dto.lastName.trim(),
      phone: null,
      passwordHash,
      role: 'host',
    });

    user.emailVerifiedAt = null;
    await this.usersRepository.save(user);

    await this.recordAuthActivity({
      type: 'user_signed_up',
      source: 'web',
      user,
      title: 'Host signed up',
      summary: `${user.email} created a host account (email pending verification)`,
    });

    const devPayload = await this.issueEmailVerificationOtp(user);

    return {
      verificationRequired: true,
      email: user.email,
      role: user.role,
      message: 'Enter the 6-digit code sent to your email to finish signup.',
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
      },
      ...devPayload,
    };
  }

  private async localHostSignIn(email: string, password: string) {
    const user = await this.usersRepository
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.email = :email', { email })
      .getOne();

    if (!user?.passwordHash) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const passwordMatches = await bcrypt.compare(password, user.passwordHash);

    if (!passwordMatches) {
      throw new UnauthorizedException('Invalid email or password');
    }

    if (user.role !== 'host') {
      throw new UnauthorizedException('Use chef sign in for chef accounts');
    }

    this.assertEmailVerified(user);

    await this.assertActiveSubscription(user);

    const { accessToken, expiresIn } = createLocalAccessToken({
      sub: user.id,
      email: user.email,
      role: user.role,
    });

    await this.recordAuthActivity({
      type: 'user_signed_in',
      source: 'web',
      user,
      title: 'Host signed in',
      summary: `${user.email} signed in on web`,
    });

    return this.formatHostAuthResponse(user, {
      accessToken,
      refreshToken: null,
      expiresIn,
    });
  }

  private async localAdminSignIn(email: string, password: string) {
    const user = await this.usersRepository
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.email = :email', { email })
      .getOne();

    if (!user?.passwordHash || user.role !== 'admin') {
      throw new UnauthorizedException('Invalid email or password');
    }

    const passwordMatches = await bcrypt.compare(password, user.passwordHash);

    if (!passwordMatches) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const { accessToken, expiresIn } = createLocalAccessToken({
      sub: user.id,
      email: user.email,
      role: user.role,
    });

    await this.recordAuthActivity({
      type: 'user_signed_in',
      source: 'admin',
      user,
      title: 'Admin signed in',
      summary: `${user.email} signed in to the admin console`,
    });

    return {
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role,
      },
      session: {
        accessToken,
        refreshToken: null,
        expiresIn,
      },
    };
  }

  private async assertActiveSubscription(user: User) {
    const audience = user.role === 'chef' ? 'chef' : 'host';
    const now = new Date();

    const active = await this.subscriptionsRepository
      .createQueryBuilder('subscription')
      .where('subscription.status = :status', { status: 'active' })
      .andWhere('subscription.audience = :audience', { audience })
      .andWhere(
        '(subscription.userId = :userId OR LOWER(subscription.email) = :email)',
        { userId: user.id, email: user.email },
      )
      .andWhere(
        '(subscription.currentPeriodEnd IS NULL OR subscription.currentPeriodEnd > :now)',
        { now },
      )
      .getOne();

    if (active) {
      return;
    }

    throw new ForbiddenException({
      statusCode: 403,
      code: 'SUBSCRIPTION_REQUIRED',
      message: 'An active membership is required to sign in.',
      checkoutPath: `/pricing?audience=${audience}`,
    });
  }

  private async recordAuthActivity(input: {
    type:
      | 'user_signed_in'
      | 'user_signed_up'
      | 'user_signed_out'
      | 'password_reset_requested'
      | 'password_reset';
    source: string;
    user: User;
    title: string;
    summary: string;
  }) {
    if (!this.activityService) {
      return;
    }

    try {
      await this.activityService.record({
        type: input.type,
        source: input.source,
        actorUserId: input.user.id,
        actorEmail: input.user.email,
        title: input.title,
        summary: input.summary,
        payload: { role: input.user.role },
      });
    } catch {
      // Activity logging must never block auth.
    }
  }

  private async supabaseChefSignIn(email: string, password: string) {
    if (!this.supabaseService) {
      throw new InternalServerErrorException('Supabase auth is not configured');
    }

    const session = await this.supabaseService.signInWithPassword(
      email,
      password,
    );

    if (!session) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const user = await this.usersRepository.findOne({ where: { email } });

    if (!user) {
      throw new NotFoundException('Chef account not found');
    }

    const chefProfile = await this.chefProfilesRepository.findOne({
      where: { userId: user.id },
    });

    if (!chefProfile) {
      throw new NotFoundException('Chef profile not found');
    }

    await this.assertActiveSubscription(user);

    return this.formatAuthResponse(user, chefProfile, {
      accessToken: session.access_token,
      refreshToken: session.refresh_token,
      expiresIn: session.expires_in,
    });
  }

  private async localChefSignup(dto: ChefSignupDto) {
    const email = dto.account.email.trim().toLowerCase();
    const existingUser = await this.usersRepository.findOne({ where: { email } });

    if (existingUser) {
      throw new ConflictException('An account with this email already exists');
    }

    const userId = randomUUID();
    const passwordHash = await bcrypt.hash(dto.account.password, 12);

    const user = this.usersRepository.create({
      id: userId,
      email,
      firstName: dto.account.firstName.trim(),
      lastName: dto.account.lastName.trim(),
      phone: dto.account.phone.trim(),
      passwordHash,
      role: 'chef',
    });

    const slug = await this.createChefSlug(dto.profile.displayName.trim());

    const chefProfile = this.chefProfilesRepository.create({
      userId,
      displayName: dto.profile.displayName.trim(),
      slug,
      bio: dto.profile.bio.trim(),
      experience: dto.profile.experience,
      specialties: dto.profile.specialties,
      services: dto.profile.services,
      areas: dto.profile.areas,
      status: 'pending_review',
      pricePerDay: 75000,
      rating: 0,
      reviewCount: 0,
      isAvailable: true,
    });

    user.emailVerifiedAt = null;

    await this.dataSource.transaction(async (manager) => {
      await manager.save(user);
      await manager.save(chefProfile);
    });

    const devPayload = await this.issueEmailVerificationOtp(user);

    return {
      verificationRequired: true,
      email: user.email,
      role: user.role,
      message: 'Enter the 6-digit code sent to your email to finish signup.',
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
      },
      chefProfile: {
        id: chefProfile.id,
        displayName: chefProfile.displayName,
        status: chefProfile.status,
      },
      ...devPayload,
    };
  }

  private async supabaseChefSignup(dto: ChefSignupDto) {
    if (!this.supabaseService) {
      throw new InternalServerErrorException('Supabase auth is not configured');
    }

    const email = dto.account.email.trim().toLowerCase();
    const existingUser = await this.usersRepository.findOne({ where: { email } });
    if (existingUser) {
      throw new ConflictException('An account with this email already exists');
    }

    let supabaseUserId: string | null = null;

    try {
      const supabaseUser = await this.supabaseService.createChefUser({
        email,
        password: dto.account.password,
        firstName: dto.account.firstName.trim(),
        lastName: dto.account.lastName.trim(),
        phone: dto.account.phone.trim(),
      });
      supabaseUserId = supabaseUser.id;

      const user = this.usersRepository.create({
        id: supabaseUser.id,
        email,
        firstName: dto.account.firstName.trim(),
        lastName: dto.account.lastName.trim(),
        phone: dto.account.phone.trim(),
        role: 'chef',
      });

      const slug = await this.createChefSlug(dto.profile.displayName.trim());

      const chefProfile = this.chefProfilesRepository.create({
        userId: supabaseUser.id,
        displayName: dto.profile.displayName.trim(),
        slug,
        bio: dto.profile.bio.trim(),
        experience: dto.profile.experience,
        specialties: dto.profile.specialties,
        services: dto.profile.services,
        areas: dto.profile.areas,
        status: 'pending_review',
        pricePerDay: 75000,
        rating: 0,
        reviewCount: 0,
        isAvailable: true,
      });

      await this.dataSource.transaction(async (manager) => {
        await manager.save(user);
        await manager.save(chefProfile);
      });

      const session = await this.supabaseService.signInWithPassword(
        email,
        dto.account.password,
      );

      return {
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
        },
        chefProfile: {
          id: chefProfile.id,
          displayName: chefProfile.displayName,
          status: chefProfile.status,
        },
        session: session
          ? {
              accessToken: session.access_token,
              refreshToken: session.refresh_token,
              expiresIn: session.expires_in,
            }
          : null,
      };
    } catch (error) {
      if (supabaseUserId) {
        await this.supabaseService.deleteUser(supabaseUserId);
      }

      if (
        error instanceof BadRequestException ||
        error instanceof ConflictException
      ) {
        throw error;
      }

      const message =
        error instanceof Error ? error.message : 'Chef signup failed';

      if (message.toLowerCase().includes('already been registered')) {
        throw new ConflictException('An account with this email already exists');
      }

      throw new InternalServerErrorException(message);
    }
  }

  private async createChefSlug(displayName: string) {
    return buildUniqueChefSlug(displayName, async (candidate) => {
      const existing = await this.chefProfilesRepository.findOne({
        where: { slug: candidate },
      });

      return Boolean(existing);
    });
  }

  private assertEmailVerified(user: User) {
    if (user.emailVerifiedAt) {
      return;
    }

    throw new ForbiddenException({
      statusCode: 403,
      code: 'EMAIL_NOT_VERIFIED',
      message: 'Verify your email before signing in.',
      email: user.email,
    });
  }

  private async issueEmailVerificationOtp(user: User) {
    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    const codeHash = hashOtpCode(code);
    const expiresAt = new Date(Date.now() + EMAIL_OTP_TTL_MS);

    await this.emailOtpsRepository.update(
      { userId: user.id, usedAt: IsNull() },
      { usedAt: new Date() },
    );

    await this.emailOtpsRepository.save(
      this.emailOtpsRepository.create({
        userId: user.id,
        codeHash,
        expiresAt,
        usedAt: null,
      }),
    );

    const sendResult = await this.emailService.sendSignupOtp(user.email, code);

    const extras: {
      yopmailInboxUrl?: string;
      devOtp?: string;
      emailDelivered?: boolean;
    } = {
      emailDelivered: sendResult.delivered,
    };

    const yopmailUrl = yopmailInboxUrl(user.email);
    if (yopmailUrl) {
      extras.yopmailInboxUrl = yopmailUrl;
    }

    if (!sendResult.delivered && process.env.NODE_ENV !== 'production') {
      extras.devOtp = code;
    }

    return extras;
  }

  private async createSessionAfterVerification(user: User) {
    if (user.role === 'host') {
      const { accessToken, expiresIn } = createLocalAccessToken({
        sub: user.id,
        email: user.email,
        role: user.role,
      });

      return this.formatHostAuthResponse(user, {
        accessToken,
        refreshToken: null,
        expiresIn,
      });
    }

    if (user.role === 'chef') {
      const chefProfile = await this.chefProfilesRepository.findOne({
        where: { userId: user.id },
      });

      if (!chefProfile) {
        throw new NotFoundException('Chef profile not found');
      }

      const { accessToken, expiresIn } = createLocalAccessToken({
        sub: user.id,
        email: user.email,
        role: user.role,
      });

      return this.formatAuthResponse(user, chefProfile, {
        accessToken,
        refreshToken: null,
        expiresIn,
      });
    }

    throw new BadRequestException('Unsupported account type');
  }
}

function hashResetToken(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

function hashOtpCode(code: string) {
  return createHash('sha256').update(code).digest('hex');
}

function yopmailInboxUrl(email: string): string | undefined {
  const normalized = email.trim().toLowerCase();
  if (!normalized.endsWith('@yopmail.com')) {
    return undefined;
  }

  const inbox = normalized.split('@')[0];
  return `https://yopmail.com/wm?login=${encodeURIComponent(inbox)}`;
}
