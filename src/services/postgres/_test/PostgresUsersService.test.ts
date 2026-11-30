import UsersTableTestHelper from '../../../../tests/UsersTableTestHelper';
import AuthenticationsTableTestHelper from '../../../../tests/AuthenticationsTableTestHelper';
import { createMockCacheService } from '../../../../tests/mockCacheService';
import { InvariantError } from '../../../exceptions/InvariantError';
import { NotFoundError } from '../../../exceptions/NotFoundError';
import { AuthenticationError } from '../../../exceptions/AuthenticationError';
import { TooManyRequestsError } from '../../../exceptions/TooManyRequestsError';
import prisma from '../../../helpers/prisma';
import pool from '../pool';
import { MAX_OTP_ATTEMPTS, PostgresUsersService } from '../PostgresUsersService';

const createService = () => new PostgresUsersService(prisma, createMockCacheService());

// Cache mock backed by a plain object, with an attempt counter that starts at
// `previousAttempts`, so OTP tests can see what was stored and deleted.
const createOtpCache = (store: Record<string, string>, previousAttempts = 0) => {
  const cache = createMockCacheService();
  let attempts = previousAttempts;

  cache.get.mockImplementation(async (key) => {
    if (key in store) return store[key];
    throw new Error('Cache not found');
  });
  cache.delete.mockImplementation(async (key) => {
    // eslint-disable-next-line no-param-reassign
    delete store[key];
    return 1;
  });
  cache.increment.mockImplementation(async () => {
    attempts += 1;
    return attempts;
  });

  return cache;
};

describe('PostgresUsersService', () => {
  afterEach(async () => {
    await UsersTableTestHelper.cleanTable();
  });

  afterAll(async () => {
    await pool.end();
    await prisma.$disconnect();
  });

  describe('addUser function', () => {
    it('should throw InvariantError when the required input is not complete', async () => {
      // Arrange
      const usersService = createService();

      // Action & Assert
      // @ts-expect-error: email is intentionally missing
      await expect(usersService.addUser({
        username: 'testing', password: 'secret', fullname: 'Testing testing',
      })).rejects.toThrow(InvariantError);
    });

    it('should persist register user and return registered user correctly', async () => {
      // Arrange
      const usersService = createService();

      // Action
      await usersService.addUser({
        email: 'testing@gmail.com', username: 'testing', password: 'secret', fullname: 'Testing testing',
      });

      // Assert
      const users = await UsersTableTestHelper.findUsersByUsername('testing');
      expect(users).toHaveLength(1);
    });
  });

  describe('getUserById function', () => {
    it('should throw NotFoundError when user id not found', async () => {
      // Arrange
      await UsersTableTestHelper.addUser({ id: 'user-123' });
      const usersService = createService();

      // Action & Assert
      return expect(usersService.getUserById('user-456'))
        .rejects
        .toThrow(NotFoundError);
    });

    it('should return correct data when user id found', async () => {
      // Arrange
      await UsersTableTestHelper.addUser({ id: 'user-123' });
      const usersService = createService();

      // Action
      const user = await usersService.getUserById('user-123');

      // Assert
      expect(user).toStrictEqual({
        id: 'user-123',
        email: 'testing@gmail.com',
        username: 'testing',
        fullname: 'Testing testing',
        description: 'This is a testing account',
        is_active: false,
        is_banned: false,
        picture: 'path/to/file',
      });
    });
  });

  describe('getUserByEmail function', () => {
    it('should throw NotFoundError when user email not found', async () => {
      // Arrange
      await UsersTableTestHelper.addUser({ email: 'testing@gmail.com' });
      const usersService = createService();

      // Action & Assert
      return expect(usersService.getUserByEmail('testing@yahoo.com'))
        .rejects
        .toThrow(NotFoundError);
    });

    it('should return correct data when user email found', async () => {
      // Arrange
      await UsersTableTestHelper.addUser({ email: 'testing@gmail.com' });
      const usersService = createService();

      // Action
      const user = await usersService.getUserByEmail('testing@gmail.com');

      // Assert
      expect(user).toStrictEqual({ id: 'user-123', username: 'testing' });
    });
  });

  describe('verifyNewUsername function', () => {
    it('should throw InvariantError when username is already used', async () => {
      // Arrange
      await UsersTableTestHelper.addUser({ username: 'dicoding' }); // memasukan user baru dengan username dicoding
      const usersService = createService();

      // Action & Assert
      await expect(usersService.verifyNewUsername('dicoding')).rejects.toThrow(InvariantError);
    });

    it('should not throw InvariantError when username is available', async () => {
      // Arrange
      const usersService = createService();

      // Action & Assert
      await expect(usersService.verifyNewUsername('dicoding')).resolves.not.toThrow(InvariantError);
    });
  });

  describe('verifyNewEmail function', () => {
    it('should throw InvariantError when email is already used', async () => {
      // Arrange
      await UsersTableTestHelper.addUser({});
      const usersService = createService();

      // Action & Assert
      await expect(usersService.verifyNewEmail('testing@gmail.com')).rejects.toThrow(InvariantError);
    });

    it('should not throw InvariantError when email is available', async () => {
      // Arrange
      const usersService = createService();

      // Action & Assert
      await expect(usersService.verifyNewEmail('testing@gmail.com')).resolves.not.toThrow(InvariantError);
    });
  });

  describe('verifyUserCredential function', () => {
    it('should throw AuthenticationError when user credential not match', async () => {
      // Arrange
      await UsersTableTestHelper.addUser({});
      const usersService = createService();

      // Action & Assert
      await expect(usersService.verifyUserCredential('testing2@gmail.com', 'secret')).rejects.toThrow(AuthenticationError);
      await expect(usersService.verifyUserCredential('testing@gmail.com', 'secret2')).rejects.toThrow(AuthenticationError);
      await expect(usersService.verifyUserCredential('testing2', 'secret')).rejects.toThrow(AuthenticationError);
      await expect(usersService.verifyUserCredential('testing', 'secret2')).rejects.toThrow(AuthenticationError);
    });

    it('should return correct user id when user credential match and user is active', async () => {
      // Arrange
      await UsersTableTestHelper.addUser({ id: 'user-123', isActive: true });
      const usersService = createService();

      // Action
      const userIdWithEmail = await usersService.verifyUserCredential('testing@gmail.com', 'secret');
      const userIdWithUsername = await usersService.verifyUserCredential('testing', 'secret');

      // Assert
      expect(userIdWithEmail).toStrictEqual('user-123');
      expect(userIdWithUsername).toStrictEqual('user-123');
    });
  });

  describe('activateUserById function', () => {
    it('should activate user and clear the OTP when the code matches', async () => {
      // Arrange
      await UsersTableTestHelper.addUser({ id: 'user-123', isActive: false });
      const store = { 'verify:user-123': '123456' };
      const cache = createOtpCache(store);
      const usersService = new PostgresUsersService(prisma, cache);

      // Action
      await usersService.activateUserById('user-123', '123456');

      // Assert
      const [user] = await UsersTableTestHelper.findUsersById('user-123');
      expect(user.is_active).toBe(true);
      expect(store).not.toHaveProperty('verify:user-123');
      expect(cache.delete).toHaveBeenCalledWith('otp-attempts:verify:user-123');
    });

    it('should throw InvariantError and keep user inactive when the code is wrong', async () => {
      // Arrange
      await UsersTableTestHelper.addUser({ id: 'user-123', isActive: false });
      const cache = createOtpCache({ 'verify:user-123': '123456' });
      const usersService = new PostgresUsersService(prisma, cache);

      // Action & Assert
      await expect(usersService.activateUserById('user-123', '000000'))
        .rejects.toThrow(InvariantError);
      const [user] = await UsersTableTestHelper.findUsersById('user-123');
      expect(user.is_active).toBe(false);
    });

    it('should throw InvariantError when no code was requested', async () => {
      // Arrange
      await UsersTableTestHelper.addUser({ id: 'user-123', isActive: false });
      const usersService = new PostgresUsersService(prisma, createOtpCache({}));

      // Action & Assert
      await expect(usersService.activateUserById('user-123', '123456'))
        .rejects.toThrow(InvariantError);
    });

    it('should count every attempt before checking the code', async () => {
      // Arrange
      await UsersTableTestHelper.addUser({ id: 'user-123', isActive: false });
      const cache = createOtpCache({ 'verify:user-123': '123456' });
      const usersService = new PostgresUsersService(prisma, cache);

      // Action
      await expect(usersService.activateUserById('user-123', '000000'))
        .rejects.toThrow(InvariantError);

      // Assert
      expect(cache.increment).toHaveBeenCalledWith('otp-attempts:verify:user-123', expect.any(Number));
    });

    it('should throw TooManyRequestsError once the attempt limit is exceeded, even with the right code', async () => {
      // Arrange
      await UsersTableTestHelper.addUser({ id: 'user-123', isActive: false });
      const cache = createOtpCache({ 'verify:user-123': '123456' }, MAX_OTP_ATTEMPTS);
      const usersService = new PostgresUsersService(prisma, cache);

      // Action & Assert
      await expect(usersService.activateUserById('user-123', '123456'))
        .rejects.toThrow(TooManyRequestsError);
      const [user] = await UsersTableTestHelper.findUsersById('user-123');
      expect(user.is_active).toBe(false);
      expect(cache.get).not.toHaveBeenCalled();
    });

    it('should burn the code on the last allowed failed attempt', async () => {
      // Arrange
      await UsersTableTestHelper.addUser({ id: 'user-123', isActive: false });
      const store = { 'verify:user-123': '123456' };
      const cache = createOtpCache(store, MAX_OTP_ATTEMPTS - 1);
      const usersService = new PostgresUsersService(prisma, cache);

      // Action & Assert
      await expect(usersService.activateUserById('user-123', '000000'))
        .rejects.toThrow(InvariantError);
      expect(store).not.toHaveProperty('verify:user-123');
    });
  });

  describe('resetUserPasswordById function', () => {
    beforeEach(async () => {
      await UsersTableTestHelper.addUser({ id: 'user-123' });
      await UsersTableTestHelper.addUser({
        id: 'user-456', email: 'other@gmail.com', username: 'other',
      });
      await AuthenticationsTableTestHelper.addToken('token-a', 'user-123');
      await AuthenticationsTableTestHelper.addToken('token-b', 'user-123');
      await AuthenticationsTableTestHelper.addToken('token-other', 'user-456');
    });

    afterEach(async () => {
      await AuthenticationsTableTestHelper.cleanTable();
    });

    it('should change the password and revoke only that user\'s refresh tokens', async () => {
      // Arrange
      const store = { 'forgot:user-123': '123456' };
      const usersService = new PostgresUsersService(prisma, createOtpCache(store));

      // Action
      await usersService.resetUserPasswordById('user-123', '123456', 'newpassword');

      // Assert
      await expect(usersService.verifyUserCredential('testing', 'newpassword'))
        .resolves.toBe('user-123');
      await expect(usersService.verifyUserCredential('testing', 'secret'))
        .rejects.toThrow(AuthenticationError);
      expect(await AuthenticationsTableTestHelper.findTokensByUserId('user-123')).toHaveLength(0);
      expect(await AuthenticationsTableTestHelper.findTokensByUserId('user-456')).toHaveLength(1);
      expect(store).not.toHaveProperty('forgot:user-123');
    });

    it('should keep password and sessions when the code is wrong', async () => {
      // Arrange
      const usersService = new PostgresUsersService(
        prisma,
        createOtpCache({ 'forgot:user-123': '123456' }),
      );

      // Action & Assert
      await expect(usersService.resetUserPasswordById('user-123', '000000', 'newpassword'))
        .rejects.toThrow(InvariantError);
      await expect(usersService.verifyUserCredential('testing', 'secret'))
        .resolves.toBe('user-123');
      expect(await AuthenticationsTableTestHelper.findTokensByUserId('user-123')).toHaveLength(2);
    });

    it('should throw TooManyRequestsError once the attempt limit is exceeded', async () => {
      // Arrange
      const usersService = new PostgresUsersService(
        prisma,
        createOtpCache({ 'forgot:user-123': '123456' }, MAX_OTP_ATTEMPTS),
      );

      // Action & Assert
      await expect(usersService.resetUserPasswordById('user-123', '123456', 'newpassword'))
        .rejects.toThrow(TooManyRequestsError);
      await expect(usersService.verifyUserCredential('testing', 'secret'))
        .resolves.toBe('user-123');
    });
  });
});
