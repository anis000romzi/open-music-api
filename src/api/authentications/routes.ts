import Hapi from '@hapi/hapi';
import Joi from 'joi';
import { AuthenticationsHandler } from './handler';
import {
  PostAuthenticationPayloadSchema,
  PostForgotPasswordPayloadSchema,
  PostVerificationCodePayloadSchema,
} from '../../validator/authentications/schema';
import { fail, success } from '../../docs/schemas';

const AccessTokenResponse = Joi.object({
  status: Joi.string().example('success'),
  data: Joi.object({
    accessToken: Joi.string().example('eyJhbGciOi...'),
  }),
}).label('AccessTokenResponse');

const ForgotPasswordResponse = Joi.object({
  status: Joi.string().example('success'),
  message: Joi.string().example('OTP code has been sent'),
  data: Joi.object({
    userId: Joi.string().example('user-Qbax5Oy7L8WKf74l'),
  }),
}).label('ForgotPasswordResponse');

const refreshTokenNote = 'Reads the refresh token from the HTTP-only `refresh-token` cookie set at login, so send the request with credentials (cookies) included.';

export const routes = (handler: AuthenticationsHandler): Hapi.ServerRoute[] => [
  {
    method: 'POST',
    path: '/authentications',
    handler: handler.postAuthenticationHandler,
    options: {
      description: 'Login',
      notes: 'Returns an accessToken in the body and sets the refresh token as an HTTP-only `refresh-token` cookie',
      tags: ['api'],
      plugins: {
        'hapi-swagger': {
          validate: { payload: PostAuthenticationPayloadSchema.label('LoginPayload') },
          responses: {
            201: success('Logged in', AccessTokenResponse),
            400: fail('Invalid payload'),
            401: fail('Wrong username/email or password, or the account is banned'),
          },
        },
      },
    },
  },
  {
    method: 'PUT',
    path: '/authentications',
    handler: handler.putAuthenticationHandler,
    options: {
      description: 'Refresh access token',
      notes: `Returns a new accessToken. ${refreshTokenNote}`,
      tags: ['api'],
      plugins: {
        'hapi-swagger': {
          responses: {
            200: success('New access token', AccessTokenResponse),
            400: fail('Missing or invalid refresh token'),
            401: fail('The account is banned'),
          },
        },
      },
    },
  },
  {
    method: 'DELETE',
    path: '/authentications',
    handler: handler.deleteAuthenticationHandler,
    options: {
      description: 'Logout',
      notes: `Deletes the refresh token and clears the cookie. ${refreshTokenNote}`,
      tags: ['api'],
      plugins: {
        'hapi-swagger': {
          responses: {
            200: success('Logged out'),
            400: fail('Missing or invalid refresh token'),
          },
        },
      },
    },
  },
  {
    method: 'POST',
    path: '/authentications/verifications',
    handler: handler.postVerificationCodeHandler,
    options: {
      description: 'Send account verification OTP',
      notes: 'Emails a 6-digit OTP to an unverified user. Use it with `POST /users/{id}/verify`. Limited to one request per minute per user.',
      tags: ['api'],
      plugins: {
        'hapi-swagger': {
          validate: { payload: PostVerificationCodePayloadSchema.label('VerificationCodePayload') },
          responses: {
            201: success('OTP sent'),
            400: fail('Invalid payload, or the user is already verified'),
            404: fail('User not found'),
            429: fail('An OTP was requested less than a minute ago'),
          },
        },
      },
    },
  },
  {
    method: 'POST',
    path: '/authentications/forgotpassword',
    handler: handler.postResetPasswordRequest,
    options: {
      description: 'Send password reset OTP',
      notes: 'Emails a 6-digit OTP to the user with this email. Use it with `PUT /users/{id}/resetpassword`. Limited to one request per minute per user.',
      tags: ['api'],
      plugins: {
        'hapi-swagger': {
          validate: { payload: PostForgotPasswordPayloadSchema.label('ForgotPasswordPayload') },
          responses: {
            201: success('OTP sent', ForgotPasswordResponse),
            400: fail('Invalid payload'),
            404: fail('No user with this email'),
            429: fail('An OTP was requested less than a minute ago'),
          },
        },
      },
    },
  },
];
