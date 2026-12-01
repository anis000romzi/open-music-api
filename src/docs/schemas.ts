import Joi from 'joi';

// Shared Swagger building blocks. hapi-swagger merges definitions by label,
// so each label below must only ever be used for this exact schema.

export const bearerAuth = [{ Bearer: [] }];

const FailResponse = Joi.object({
  status: Joi.string().example('fail'),
  message: Joi.string(),
}).label('FailResponse');

export const MessageResponse = Joi.object({
  status: Joi.string().example('success'),
  message: Joi.string(),
}).label('MessageResponse');

export const fail = (description: string) => ({ description, schema: FailResponse });

export const success = (description: string, schema: Joi.Schema = MessageResponse) => ({
  description,
  schema,
});

export const IdParams = Joi.object({
  id: Joi.string().required().example('user-Qbax5Oy7L8WKf74l'),
});
