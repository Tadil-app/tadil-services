import { InvalidCommandException } from '@tadil-common';
import {
  UsersRepository,
  User,
  ROLE,
  LOGIN_REQUEST_STATUS,
  isDeletedAccountPhone,
} from '@tadil-users';
import * as jwt from 'jsonwebtoken';
import { v4 as uuid } from 'uuid';
import { sessionTokenClaims } from './session-token';

export type LoginStatus = 'authenticated' | 'signup_required' | 'pending' | 'rejected';

export interface LoginResponse {
  status: LoginStatus;
  token?: string;
  user?: User;
  message?: string;
}

/**
 * An approval that is never used must not open the account weeks later. This
 * also retires approvals left in the database from before they were single-use.
 */
const APPROVAL_TTL_MS = 24 * 60 * 60 * 1000;

export class LoginUseCase {
  constructor(
    private readonly _usersRepository: UsersRepository,
    private readonly _jwtSecret: string
  ) {}

  async execute(phone: string): Promise<LoginResponse> {
    if (!phone) {
      throw new InvalidCommandException('Phone is required');
    }
    if (isDeletedAccountPhone(phone)) {
      throw new InvalidCommandException('This account has been deleted');
    }

    let user = await this._usersRepository.getUserByPhone(phone);

    if (!user) {
      // Create skeleton customer
      user = {
        id: uuid(),
        phone,
        firstName: '',
        lastName: '',
        role: ROLE.CUSTOMER,
      };
      await this._usersRepository.createUser(user);
      return { status: 'signup_required', user };
    }

    if (user.role === ROLE.CUSTOMER) {
      // If customer is found but has no names, still redirect to signup
      if (!user.firstName || !user.lastName) {
        return { status: 'signup_required', user };
      }

      const token = this._generateToken(user);
      return { status: 'authenticated', token, user };
    }

    // For Tailors and Couriers
    const hasExpiredApproval =
      !!user.loginToken && !this._isApprovalFresh(user.loginToken);

    if (user.loginToken && !hasExpiredApproval) {
      // The stored token marks one admin approval, good for one login. Clear it
      // with null: Prisma skips undefined, which left every later login
      // (after logout or reinstall) approved without a new request.
      const token = this._generateToken(user);
      const updatedUser = { ...user, loginToken: null, loginRequestStatus: null };
      await this._usersRepository.updateUser(updatedUser);
      return { status: 'authenticated', token, user: updatedUser };
    }

    if (user.loginRequestStatus === LOGIN_REQUEST_STATUS.REJECTED) {
      return { status: 'rejected', message: 'Your login request has been rejected by the admin.' };
    }

    if (user.loginRequestStatus === LOGIN_REQUEST_STATUS.PENDING) {
      return { status: 'pending', message: 'Your login request is still pending admin approval.' };
    }

    // Otherwise, initiate a new login request, dropping any expired approval
    await this._usersRepository.updateUser({
      ...user,
      loginRequestStatus: LOGIN_REQUEST_STATUS.PENDING,
      loginToken: null,
    });

    return { status: 'pending', message: 'Login request sent to admin. Please wait for approval.' };
  }

  /** The approval is a JWT, so its `iat` is the time the admin approved. */
  private _isApprovalFresh(approval: string): boolean {
    const payload = jwt.decode(approval);
    if (!payload || typeof payload === 'string' || typeof payload.iat !== 'number') {
      return false;
    }
    return Date.now() - payload.iat * 1000 < APPROVAL_TTL_MS;
  }

  private _generateToken(user: User): string {
    return jwt.sign(sessionTokenClaims(user), this._jwtSecret, {
      expiresIn: '30d',
    });
  }
}
