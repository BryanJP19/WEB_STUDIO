/** Valida y normaliza req.body / req.query / req.params con esquemas zod. */
export const validate = (schemas) => (req, res, next) => {
  if (schemas.body) req.body = schemas.body.parse(req.body ?? {});
  if (schemas.query) req.validQuery = schemas.query.parse(req.query ?? {});
  if (schemas.params) req.validParams = schemas.params.parse(req.params ?? {});
  next();
};
