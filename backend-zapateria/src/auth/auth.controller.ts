import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
} from '@nestjs/common';
import { AuthService } from './auth.service.js';
import { LoginDto } from './dto/login.dto.js';
import { Public } from './decorators/public.decorator.js';
import {
  DocAuth,
  DocLogin,
  DocPerfil,
} from './decorators-swagger/swagger-auth.decorator.js';

interface AuthenticatedRequest {
  user: {
    id_usuario: number;
    username: string;
    nombre: string;
  };
}

@DocAuth()
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @DocLogin()
  login(@Body() loginDto: LoginDto) {
    return this.authService.login(loginDto);
  }

  @Get('me')
  @DocPerfil()
  getProfile(@Req() req: AuthenticatedRequest) {
    return this.authService.getProfile(req.user.id_usuario);
  }
}

