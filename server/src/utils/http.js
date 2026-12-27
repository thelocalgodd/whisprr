const MAX_PAGE_SIZE = 100;

/** Sends a rejected promise to the central error handler. */
const asyncHandler = (handler) => (req, res, next) =>
  Promise.resolve(handler(req, res, next)).catch(next);

const readPagination = (query, defaultLimit = 20) => {
  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(
    Math.max(parseInt(query.limit, 10) || defaultLimit, 1),
    MAX_PAGE_SIZE
  );
  return { page, limit, skip: (page - 1) * limit };
};

const paginationResult = ({ page, limit }, total) => ({
  page,
  limit,
  total,
  pages: Math.ceil(total / limit),
});

const escapeRegex = (text) =>
  String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

module.exports = { asyncHandler, readPagination, paginationResult, escapeRegex };
