import Hapi from '@hapi/hapi';
import Joi from 'joi';
import path from 'path';
import { UsersHandler } from './handler';
import {
  PutUserEmailPayloadSchema,
  PutUserPayloadSchema,
  ResetPasswordPayloadSchema,
  UserPayloadSchema,
  VerifyUserPayloadSchema,
} from '../../validator/users/schema';
import {
  bearerAuth, fail, IdParams, success,
} from '../../docs/schemas';

const UserSummary = Joi.object({
  id: Joi.string().example('user-Qbax5Oy7L8WKf74l'),
  username: Joi.string().example('johndoe'),
  fullname: Joi.string().example('John Doe'),
  description: Joi.string().allow(null),
  picture: Joi.string().allow(null).description('Profile picture URL'),
}).label('UserSummary');

const UsersListResponse = Joi.object({
  status: Joi.string().example('success'),
  data: Joi.object({
    users: Joi.array().items(UserSummary),
  }),
}).label('UsersListResponse');

const PopularUsersResponse = Joi.object({
  status: Joi.string().example('success'),
  data: Joi.object({
    users: Joi.array().items(UserSummary.keys({
      followers: Joi.number().integer().example(42),
    }).label('PopularUser')),
  }),
}).label('PopularUsersResponse');

const LoggedUserResponse = Joi.object({
  status: Joi.string().example('success'),
  data: Joi.object({
    users: UserSummary.keys({
      email: Joi.string().email(),
      is_active: Joi.boolean(),
      is_banned: Joi.boolean().allow(null),
      followers: Joi.array().items(Joi.string()).description('IDs of the users following this user'),
      listenedCount: Joi.number().integer(),
      likedCount: Joi.number().integer(),
    }).label('LoggedUser'),
  }),
}).label('LoggedUserResponse');

const UserProfileResponse = Joi.object({
  status: Joi.string().example('success'),
  data: UserSummary.keys({
    is_active: Joi.boolean(),
    is_banned: Joi.boolean().allow(null),
    followers: Joi.array().items(Joi.string()).description('IDs of the users following this user'),
    albums: Joi.array().items(Joi.object()).description('Albums by this artist'),
    singles: Joi.array().items(Joi.object()).description('Songs by this artist that are not in an album, each with a `likes` array of user IDs'),
  }).label('UserProfile'),
}).label('UserProfileResponse');

const RegisterUserResponse = Joi.object({
  status: Joi.string().example('success'),
  data: Joi.object({
    userId: Joi.string().example('user-Qbax5Oy7L8WKf74l'),
  }),
}).label('RegisterUserResponse');

const FollowerCountResponse = Joi.object({
  status: Joi.string().example('success'),
  data: Joi.object({
    followers: Joi.number().integer().example(42),
  }),
}).label('FollowerCountResponse');

const UploadPictureResponse = Joi.object({
  status: Joi.string().example('success'),
  message: Joi.string().example('Profile picture added successfully'),
  data: Joi.object({
    fileLocation: Joi.string().description('URL of the uploaded picture'),
  }),
}).label('UploadPictureResponse');

const unauthorized = { description: 'Missing, invalid, or expired access token' };

export const routes = (handler: UsersHandler): Hapi.ServerRoute[] => [
  {
    method: 'GET',
    path: '/users',
    handler: handler.getUsersHandler,
    options: {
      description: 'Get all users',
      notes: 'Returns up to 20 active users. Filter with `fullname` and/or `username` (case-insensitive partial match; a user matching either is returned).',
      tags: ['api'],
      plugins: {
        'hapi-swagger': {
          validate: {
            query: Joi.object({
              fullname: Joi.string(),
              username: Joi.string(),
            }),
          },
          responses: {
            200: success('List of users', UsersListResponse),
          },
        },
      },
    },
  },
  {
    method: 'POST',
    path: '/users',
    handler: handler.postUserHandler,
    options: {
      description: 'Register a user',
      notes: 'Creates an inactive account. Verify it with an OTP from `POST /authentications/verifications`.',
      tags: ['api'],
      plugins: {
        'hapi-swagger': {
          validate: { payload: UserPayloadSchema.label('RegisterUserPayload') },
          responses: {
            201: success('User registered', RegisterUserResponse),
            400: fail('Invalid payload, or username/email already in use'),
          },
        },
      },
    },
  },
  {
    method: 'GET',
    path: '/users/popular',
    handler: handler.getPopularUsersHandler,
    options: {
      description: 'Get popular users',
      notes: 'Returns the 20 active users with the most followers.',
      tags: ['api'],
      plugins: {
        'hapi-swagger': {
          responses: {
            200: success('List of popular users', PopularUsersResponse),
          },
        },
      },
    },
  },
  {
    method: 'GET',
    path: '/users/me',
    handler: handler.getLoggedUserHandler,
    options: {
      auth: 'openmusic_jwt_2',
      description: 'Get the logged-in user',
      notes: 'Returns the full profile of the token owner, including email. Unverified accounts are allowed.',
      tags: ['api'],
      plugins: {
        'hapi-swagger': {
          security: bearerAuth,
          responses: {
            200: success('Logged-in user', LoggedUserResponse),
            401: unauthorized,
          },
        },
      },
    },
  },
  {
    method: 'GET',
    path: '/users/followed',
    handler: handler.getFollowedUsersHandler,
    options: {
      auth: 'openmusic_jwt',
      description: 'Get followed users',
      notes: 'Returns the users the logged-in user follows.',
      tags: ['api'],
      plugins: {
        'hapi-swagger': {
          security: bearerAuth,
          responses: {
            200: success('List of followed users', UsersListResponse),
            401: unauthorized,
          },
        },
      },
    },
  },
  {
    method: 'GET',
    path: '/users/{id}',
    handler: handler.getUserByIdHandler,
    options: {
      description: 'Get user by ID',
      notes: 'Returns the public profile of a user (without email), with their followers, albums, and singles.',
      tags: ['api'],
      plugins: {
        'hapi-swagger': {
          validate: { params: IdParams },
          responses: {
            200: success('User profile', UserProfileResponse),
            404: fail('User not found'),
          },
        },
      },
    },
  },
  {
    method: 'PUT',
    path: '/users/{id}',
    handler: handler.putUserByIdHandler,
    options: {
      auth: 'openmusic_jwt',
      description: 'Edit user profile',
      notes: 'Only the account owner can edit their profile.',
      tags: ['api'],
      plugins: {
        'hapi-swagger': {
          security: bearerAuth,
          validate: {
            params: IdParams,
            payload: PutUserPayloadSchema.label('EditUserPayload'),
          },
          responses: {
            200: success('User edited'),
            400: fail('Invalid payload, or username already in use'),
            401: unauthorized,
            403: fail('Not the account owner'),
            404: fail('User not found'),
          },
        },
      },
    },
  },
  {
    method: 'POST',
    path: '/users/{id}/verify',
    handler: handler.verifyUserHandler,
    options: {
      description: 'Verify a user account',
      notes: 'Activates the account using the OTP sent by `POST /authentications/verifications`.',
      tags: ['api'],
      plugins: {
        'hapi-swagger': {
          validate: {
            params: IdParams,
            payload: VerifyUserPayloadSchema.label('VerifyUserPayload'),
          },
          responses: {
            201: success('Account verified'),
            400: fail('Invalid payload, or wrong/expired OTP'),
            429: fail('Too many failed OTP attempts'),
          },
        },
      },
    },
  },
  {
    method: 'PUT',
    path: '/users/{id}/resetpassword',
    handler: handler.resetUserPasswordHandler,
    options: {
      description: 'Reset password',
      notes: 'Sets a new password using the OTP sent by `POST /authentications/forgotpassword`.',
      tags: ['api'],
      plugins: {
        'hapi-swagger': {
          validate: {
            params: IdParams,
            payload: ResetPasswordPayloadSchema.label('ResetPasswordPayload'),
          },
          responses: {
            201: success('Password changed'),
            400: fail('Invalid payload, or wrong/expired OTP'),
            429: fail('Too many failed OTP attempts'),
          },
        },
      },
    },
  },
  {
    method: 'PUT',
    path: '/users/{id}/editemail',
    handler: handler.editUserEmailHandler,
    options: {
      // jwt_2 skips the is_active check, so unverified users can still fix a
      // mistyped email, but only for their own account.
      auth: 'openmusic_jwt_2',
      description: 'Change email of an unverified account',
      notes: 'Only works while the account is not verified yet, and only for the account owner.',
      tags: ['api'],
      plugins: {
        'hapi-swagger': {
          security: bearerAuth,
          validate: {
            params: IdParams,
            payload: PutUserEmailPayloadSchema.label('EditUserEmailPayload'),
          },
          responses: {
            200: success('Email changed'),
            400: fail('Invalid payload, or email already in use'),
            401: unauthorized,
            403: fail('Not the account owner, or the account is already verified'),
            404: fail('User not found'),
          },
        },
      },
    },
  },
  {
    method: 'POST',
    path: '/users/{id}/follow',
    handler: handler.postFollowArtistHandler,
    options: {
      auth: 'openmusic_jwt',
      description: 'Follow a user',
      tags: ['api'],
      plugins: {
        'hapi-swagger': {
          security: bearerAuth,
          validate: { params: IdParams },
          responses: {
            201: success('User followed'),
            400: fail('Could not follow the user'),
            401: unauthorized,
            404: fail('User not found'),
          },
        },
      },
    },
  },
  {
    method: 'DELETE',
    path: '/users/{id}/follow',
    handler: handler.deleteFollowArtistHandler,
    options: {
      auth: 'openmusic_jwt',
      description: 'Unfollow a user',
      tags: ['api'],
      plugins: {
        'hapi-swagger': {
          security: bearerAuth,
          validate: { params: IdParams },
          responses: {
            200: success('User unfollowed'),
            400: fail('Not following this user'),
            401: unauthorized,
          },
        },
      },
    },
  },
  {
    method: 'GET',
    path: '/users/{id}/follow',
    handler: handler.getArtistFollowerHandler,
    options: {
      description: 'Get follower count',
      notes: 'Returns how many users follow this user.',
      tags: ['api'],
      plugins: {
        'hapi-swagger': {
          validate: { params: IdParams },
          responses: {
            200: success('Follower count', FollowerCountResponse),
          },
        },
      },
    },
  },
  {
    method: 'POST',
    path: '/users/{id}/pictures',
    handler: handler.postUploadPictureHandler,
    options: {
      auth: 'openmusic_jwt',
      description: 'Upload profile picture',
      notes: 'Only the account owner can upload. Accepts apng, avif, gif, jpeg, png, or webp.',
      tags: ['api'],
      payload: {
        allow: 'multipart/form-data',
        multipart: true,
        output: 'stream',
        maxBytes: 102400000,
      },
      plugins: {
        'hapi-swagger': {
          security: bearerAuth,
          payloadType: 'form',
          validate: {
            params: IdParams,
            payload: Joi.object({
              picture: Joi.any().meta({ swaggerType: 'file' }).required().description('Image file'),
            }),
          },
          responses: {
            201: success('Picture uploaded', UploadPictureResponse),
            400: fail('Unsupported image type'),
            401: unauthorized,
            403: fail('Not the account owner'),
            404: fail('User not found'),
          },
        },
      },
    },
  },
  {
    method: 'GET',
    path: '/users/{param*}',
    handler: {
      directory: {
        path: path.resolve(__dirname, 'file'),
      },
    },
  },
];
