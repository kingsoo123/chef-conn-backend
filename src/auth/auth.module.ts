import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ActivityModule } from '../activity/activity.module';
import { Subscription } from '../billing/subscription.entity';
import { ChefProfile } from '../chefs/chef-profile.entity';
import { User } from '../users/user.entity';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { PasswordResetToken } from './password-reset-token.entity';
import { EmailVerificationOtp } from './email-verification-otp.entity';
import { AdminAuthGuard } from './guards/admin-auth.guard';
import { ChefAuthGuard } from './guards/chef-auth.guard';
import { OptionalAuthGuard } from './guards/optional-auth.guard';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      User,
      ChefProfile,
      PasswordResetToken,
      EmailVerificationOtp,
      Subscription,
    ]),
    forwardRef(() => ActivityModule),
  ],
  controllers: [AuthController],
  providers: [AuthService, ChefAuthGuard, OptionalAuthGuard, AdminAuthGuard],
  exports: [AuthService, ChefAuthGuard, OptionalAuthGuard, AdminAuthGuard],
})
export class AuthModule {}
