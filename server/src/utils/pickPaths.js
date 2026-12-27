/**
 * Copies the allowed nested values of an object to a flat MongoDB $set object.
 * Example: { profile: { bio } } becomes { "profile.bio": bio }.
 */
const pickPaths = (source, paths) => {
  const result = {};
  for (const path of paths) {
    const value = path
      .split(".")
      .reduce((item, key) => (Object.hasOwn(Object(item), key) ? item[key] : undefined), source);
    if (value !== undefined) result[path] = value;
  }
  return result;
};

module.exports = pickPaths;
