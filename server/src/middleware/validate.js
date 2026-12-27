const { validationResult } = require("express-validator");

/** Last step of a validation chain. Sends 400 when a rule fails. */
const validate = (req, res, next) => {
  const errors = validationResult(req).array();
  if (errors.length === 0) return next();
  res.status(400).json({
    error: errors[0].msg,
    errors: errors.map(({ msg, path }) => ({ msg, path })),
  });
};

module.exports = validate;
