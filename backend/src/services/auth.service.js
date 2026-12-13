const userRepository = require('../repositories/user.repository');
const {
    hashPassword,
    verifyPassword
} = require("../utils/password");

const {
   generateToken 
} = require("../utils/jwt");

async function registerUser(name, email, password) {
    if (!name || name.trim().length === 0) {
        const error = new Error("Name is required");
        error.statusCode = 400;
        throw error;
    }

    if (!email || !email.includes("@")) {
        const error = new Error("Valid email is required");
        error.statusCode = 400;
        throw error;
    }

    if (!password || password.length < 6) {
        const error = new Error("Password must be at least 6 characters long");
        error.statusCode = 400;
        throw error;
    }

    const existing_user = await userRepository.findUserByEmail(email.toLowerCase().trim());

    if (existing_user) {
        const error = new Error("Email already registered");
        error.statusCode = 409;
        throw error;
    }
    const passwordHash = await hashPassword(password);
    const user = await userRepository.createUser(name.trim(), email.toLowerCase().trim(), passwordHash);

    return user;
}

async function loginUser(email, password) {
    if (!email || !password) {
        const error = new Error("Email and password are required");
        error.statusCode = 400;
        throw error;
    }

    const user = await userRepository.findUserByEmail(email.toLowerCase().trim());

    if (!user) {
        const error = new Error("Invalid email or password");
        error.statusCode = 401;
        throw error;
    }

    const passwordCorrect = await verifyPassword(
        password,
        user.password_hash
    );

    if (!passwordCorrect) {
        const error = new Error("Invalid email or password");
        error.statusCode = 401;
        throw error;
    }

    const token = generateToken(user.id);

    return {
        token,
        user: {
            id: user.id,
            name: user.name,
            email: user.email,
            plan: user.plan || 'developer',
            created_at: user.created_at
        }
    };
}

async function getUserProfile(userId) {
    const user = await userRepository.findUserById(userId);

    if (!user) {
        const error = new Error("User not found");
        error.statusCode = 404;
        throw error;
    }

    return user;
}

async function updateUserProfile(userId, { name, currentPassword, newPassword, plan }) {
    const user = await userRepository.findUserById(userId);
    if (!user) {
        const error = new Error("User not found");
        error.statusCode = 404;
        throw error;
    }

    const updates = {};

    if (name !== undefined) {
        if (!name || name.trim().length === 0) {
            const error = new Error("Name cannot be empty");
            error.statusCode = 400;
            throw error;
        }
        updates.name = name.trim();
    }

    if (newPassword !== undefined) {
        if (!currentPassword) {
            const error = new Error("Current password is required to set a new password");
            error.statusCode = 400;
            throw error;
        }

        const fullUser = await userRepository.findUserByEmail(user.email);
        const isMatch = await verifyPassword(currentPassword, fullUser.password_hash);
        if (!isMatch) {
            const error = new Error("Current password is incorrect");
            error.statusCode = 400;
            throw error;
        }

        if (newPassword.length < 6) {
            const error = new Error("New password must be at least 6 characters long");
            error.statusCode = 400;
            throw error;
        }

        updates.passwordHash = await hashPassword(newPassword);
    }

    if (plan !== undefined) {
        const validPlans = ['developer', 'pro', 'enterprise'];
        if (!validPlans.includes(plan.toLowerCase())) {
            const error = new Error(`Invalid plan tier. Must be one of: ${validPlans.join(', ')}`);
            error.statusCode = 400;
            throw error;
        }
        updates.plan = plan.toLowerCase();
    }

    const updatedUser = await userRepository.updateUserProfile(userId, updates);
    return updatedUser;
}

module.exports = {
    registerUser,
    loginUser,
    getUserProfile,
    updateUserProfile,
};
