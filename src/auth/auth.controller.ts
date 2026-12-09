import {
  Body,
  Controller,
  Get,
  HttpCode,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { ChefSignInDto } from './dto/chef-signin.dto';
import { ChefSignOutDto } from './dto/chef-signout.dto';
import { ChefSignupDto } from './dto/chef-signup.dto';
import { ChefUpdateProfileRequestDto } from './dto/chef-update-profile.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { HostSignupDto } from './dto/host-signup.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { VerifyEmailOtpDto } from './dto/verify-email-otp.dto';
import { ResendEmailOtpDto } from './dto/resend-email-otp.dto';
import { ChefAuthGuard } from './guards/chef-auth.guard';
import { CurrentUser } from '../supabase/decorators/current-user.decorator';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('chef/signup')
  chefSignup(@Body() dto: ChefSignupDto) {
    return this.authService.chefSignup(dto);
  }

  @Post('chef/signin')
  @HttpCode(200)
  chefSignIn(@Body() dto: ChefSignInDto) {
    return this.authService.chefSignIn(dto);
  }

  @Post('chef/signout')
  @HttpCode(200)
  @UseGuards(ChefAuthGuard)
  chefSignOut(
    @CurrentUser() user: { id: string },
    @Body() dto: ChefSignOutDto,
  ) {
    return this.authService.chefSignOut(user.id, dto);
  }

  @Post('host/signup')
  hostSignup(@Body() dto: HostSignupDto) {
    return this.authService.hostSignup(dto);
  }

  @Post('host/signin')
  @HttpCode(200)
  hostSignIn(@Body() dto: ChefSignInDto) {
    return this.authService.hostSignIn(dto);
  }

  @Post('admin/signin')
  @HttpCode(200)
  adminSignIn(@Body() dto: ChefSignInDto) {
    return this.authService.adminSignIn(dto);
  }

  @Post('email/verify-otp')
  @HttpCode(200)
  verifyEmailOtp(@Body() dto: VerifyEmailOtpDto) {
    return this.authService.verifyEmailOtp(dto);
  }

  @Post('email/resend-otp')
  @HttpCode(200)
  resendEmailOtp(@Body() dto: ResendEmailOtpDto) {
    return this.authService.resendEmailOtp(dto);
  }

  @Post('password/forgot')
  @HttpCode(200)
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.authService.requestPasswordReset(dto.email);
  }

  @Post('password/reset')
  @HttpCode(200)
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPasswordWithToken(dto);
  }

  @Get('session')
  @UseGuards(ChefAuthGuard)
  getSession(@CurrentUser() user: { id: string }) {
    return this.authService.getSession(user.id);
  }

  @Get('me')
  @UseGuards(ChefAuthGuard)
  getMe(@CurrentUser() user: { id: string }) {
    return this.authService.getCurrentChef(user.id);
  }

  @Patch('chef/profile')
  @UseGuards(ChefAuthGuard)
  updateChefProfile(
    @CurrentUser() user: { id: string },
    @Body() dto: ChefUpdateProfileRequestDto,
  ) {
    return this.authService.updateChefProfile(user.id, dto);
  }
}
