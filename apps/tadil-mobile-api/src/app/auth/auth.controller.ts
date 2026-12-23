import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Put,
  Get,
  Delete,
  Inject,
  Req,
  UseGuards,
  UnauthorizedException,
  Param,
} from '@nestjs/common';
import { ApiOkResponse, ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { LoginUseCase, CompleteProfileUseCase } from '@tadil-auth';
import { InvalidCommandException } from '@tadil-common';
import {
  AuthResponseDto,
  LoginDto,
  CompleteProfileDto,
  UpdateProfileDto,
  CreateAddressDto,
  UpdateAddressDto,
  DisplayAddressDto,
} from './dtos';
import { AuthGuard } from './auth.guard';
import { sessionCutoff } from './account-status';
import {
  AddAddressUseCase,
  UpdateAddressUseCase,
  DeleteAddressUseCase,
  GetMyAddressesUseCase,
  DeleteMyAccountUseCase,
  type UsersRepository,
} from '@tadil-users';

@Controller('auth')
@ApiTags('Auth')
export class AuthController {
  constructor(
    private readonly _loginUseCase: LoginUseCase,
    private readonly _completeProfileUseCase: CompleteProfileUseCase,
    @Inject('UsersRepository')
    private readonly _usersRepository: UsersRepository,
    private readonly _addAddressUseCase: AddAddressUseCase,
    private readonly _updateAddressUseCase: UpdateAddressUseCase,
    private readonly _deleteAddressUseCase: DeleteAddressUseCase,
    private readonly _getMyAddressesUseCase: GetMyAddressesUseCase,
    private readonly _deleteMyAccountUseCase: DeleteMyAccountUseCase
  ) {}

  @Get('/me')
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get current user profile' })
  async getProfile(@Req() req: any) {
    const user = await this._usersRepository.getUserById(req.user.sub);
    if (!user) {
      throw new UnauthorizedException('User not found');
    }
    return profilePayload(user);
  }

  @Delete('/me')
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Delete the current account and its personal data',
  })
  async deleteAccount(@Req() req: any): Promise<void> {
    await this._deleteMyAccountUseCase.execute(req.user.sub);
  }

  @Post('/logout')
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Revoke every session of the current user' })
  async logout(@Req() req: any): Promise<void> {
    await this._usersRepository.revokeSessions(req.user.sub, sessionCutoff());
  }

  @Put('/me')
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update current user profile' })
  async updateProfile(@Req() req: any, @Body() dto: UpdateProfileDto) {
    const user = await this._usersRepository.getUserById(req.user.sub);
    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    const updatedUser = {
      ...user,
      firstName: dto.firstName ?? user.firstName,
      lastName: dto.lastName ?? user.lastName,
      email: dto.email ?? user.email,
    };

    await this._usersRepository.updateUser(updatedUser);

    const refreshed = await this._usersRepository.getUserById(req.user.sub);
    return profilePayload(refreshed ?? updatedUser);
  }

  @Get('/me/addresses')
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get my addresses' })
  @ApiOkResponse({ type: DisplayAddressDto, isArray: true })
  async getAddresses(@Req() req: any): Promise<DisplayAddressDto[]> {
    const addresses = await this._getMyAddressesUseCase.execute(req.user.sub);
    return addresses.map((a) => ({
      id: a.id,
      cityId: a.cityId ?? undefined,
      cityNameAr: a.cityNameAr,
      cityNameEn: a.cityNameEn,
      cityNameBn: a.cityNameBn,
      cityNameHi: a.cityNameHi,
      cityNameUr: a.cityNameUr,
      districtId: a.districtId ?? undefined,
      districtNameAr: a.districtNameAr,
      districtNameEn: a.districtNameEn,
      districtNameBn: a.districtNameBn,
      districtNameHi: a.districtNameHi,
      districtNameUr: a.districtNameUr,
      street: a.street ?? undefined,
      streetAr: a.streetAr ?? undefined,
      streetEn: a.streetEn ?? undefined,
      streetBn: a.streetBn ?? undefined,
      streetHi: a.streetHi ?? undefined,
      streetUr: a.streetUr ?? undefined,
      latitude: a.latitude ?? undefined,
      longitude: a.longitude ?? undefined,
      userId: a.userId,
    }));
  }

  @Post('/me/addresses')
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Add a new address' })
  async addAddress(@Req() req: any, @Body() dto: CreateAddressDto) {
    try {
      await this._addAddressUseCase.execute({
        userId: req.user.sub,
        ...dto,
      });
    } catch (error) {
      if (error instanceof InvalidCommandException) {
        throw new BadRequestException(error.message);
      }
      throw error;
    }
  }

  @Put('/me/addresses/:id')
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update an existing address' })
  async updateAddress(
    @Req() req: any,
    @Param('id') id: string,
    @Body() dto: UpdateAddressDto
  ) {
    try {
      await this._updateAddressUseCase.execute({
        id,
        role: req.user.role,
        ...dto,
      });
    } catch (error) {
      if (error instanceof InvalidCommandException) {
        if (error.message === 'Address is used by an open order') {
          throw new ConflictException(error.message);
        }
        throw new BadRequestException(error.message);
      }
      throw error;
    }
  }

  @Delete('/me/addresses/:id')
  @UseGuards(AuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete an address' })
  async deleteAddress(@Req() req: any, @Param('id') id: string) {
    try {
      await this._deleteAddressUseCase.execute({
        id,
        userId: req.user.sub,
        role: req.user.role,
      });
    } catch (error) {
      if (error instanceof InvalidCommandException) {
        if (error.message === 'Address is used by an open order') {
          throw new ConflictException(error.message);
        }
        throw new BadRequestException(error.message);
      }
      throw error;
    }
  }

  @Post('/login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Login or initiate registration with phone number' })
  @ApiOkResponse({
    description: 'Login status returned',
    type: AuthResponseDto,
  })
  async login(@Body() dto: LoginDto): Promise<AuthResponseDto> {
    const result = await this._loginUseCase.execute(dto.phone);
    return {
      status: result.status,
      token: result.token,
      message: result.message,
      user: result.user ? profilePayload(result.user) : undefined,
    };
  }

  @Put('/complete-profile')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Complete skeleton user profile' })
  @ApiOkResponse({
    description: 'Profile completed and authenticated',
    type: AuthResponseDto,
  })
  async completeProfile(@Body() dto: CompleteProfileDto): Promise<AuthResponseDto> {
    const result = await this._completeProfileUseCase.execute(dto.phone, dto.firstName, dto.lastName);
    return {
      status: 'authenticated',
      token: result.token,
      user: profilePayload(result.user),
    };
  }
}

function profilePayload(user: {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  role: string;
  email?: string;
  addresses?: Array<{
    cityId?: number | null;
    cityNameAr: string;
    cityNameEn: string;
    cityNameBn: string;
    cityNameHi: string;
    cityNameUr: string;
    districtId?: string | null;
    districtNameAr?: string;
    districtNameEn?: string;
    districtNameBn?: string;
    districtNameHi?: string;
    districtNameUr?: string;
  }>;
  coverages?: Array<{
    cityId?: number | null;
    cityNameAr: string;
    cityNameEn: string;
    cityNameBn: string;
    cityNameHi: string;
    cityNameUr: string;
    districtId?: string | null;
    districtNameAr?: string;
    districtNameEn?: string;
    districtNameBn?: string;
    districtNameHi?: string;
    districtNameUr?: string;
  }>;
}) {
  const stored = user.coverages ?? [];
  const address = user.addresses?.[0];
  const coverages =
    stored.length > 0
      ? stored
      : (user.role === 'tailor' || user.role === 'courier') && address
        ? [
            {
              cityId: address.cityId,
              cityNameAr: address.cityNameAr,
              cityNameEn: address.cityNameEn,
              cityNameBn: address.cityNameBn,
              cityNameHi: address.cityNameHi,
              cityNameUr: address.cityNameUr,
              districtId: address.districtId ?? null,
              districtNameAr: address.districtNameAr,
              districtNameEn: address.districtNameEn,
              districtNameBn: address.districtNameBn,
              districtNameHi: address.districtNameHi,
              districtNameUr: address.districtNameUr,
            },
          ]
        : [];

  return {
    id: user.id,
    firstName: user.firstName,
    lastName: user.lastName,
    phone: user.phone,
    role: user.role,
    email: user.email ?? undefined,
    addresses: user.addresses,
    coverages,
  };
}
