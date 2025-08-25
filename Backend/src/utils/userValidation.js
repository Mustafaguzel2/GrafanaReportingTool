const validateUser = (user) => {
  const { username, email, password, role } = user;
  if (!username || !email || !password || !role) {
    throw new Error("Missing required fields");
  }
  if (username.length < 3 || username.length > 20) {
    throw new Error("Username must be between 3 and 20 characters");
  }
  if (!email.includes("@") || !email.includes(".")) {
    throw new Error("Invalid email address");
  }
  if (password.length < 8) {
    throw new Error("Password must be at least 8 characters long");
  }
  if (role !== "ADMIN" && role !== "CREATOR") {
    throw new Error("Invalid role (ADMIN or CREATOR)");
  }
  return true;
};

const validateUserUpdate = (user) => {
  const { username, email, role } = user;
  if (!username || !email || !role) {
    throw new Error("Missing required fields");
  }
  if (username.length < 3 || username.length > 20) {
    throw new Error("Username must be between 3 and 20 characters");
  }
  if (!email.includes("@") || !email.includes(".")) {
    throw new Error("Invalid email address");
  }
  if (role !== "ADMIN" && role !== "CREATOR") {
    throw new Error("Invalid role (ADMIN or CREATOR)");
  }
  return true;
};

module.exports = { validateUser, validateUserUpdate };