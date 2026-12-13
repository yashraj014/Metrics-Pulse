const authService = require("../services/auth.service");

async function registerUser(req, res) {
    try {
        const { name, email, password } = req.body;

        const user = await authService.registerUser(
            name,
            email,
            password
        );

        return res.status(201).json({
            message: "Successfully registered",
            user
        });

    } catch (error) {
        return res.status(error.statusCode || 500).json({
            message: error.message || "Something went wrong"
        });
    }
}

async function loginUser(req, res) {
    try {
        const { email, password } = req.body;

        const result = await authService.loginUser(email, password);

        return res.status(200).json({
            message: "Login Successful",
            token: result.token,
            user: result.user
        });
    } catch (error) {
        return res.status(error.statusCode || 500).json({
            message: error.message || "Something went wrong"
        });
    }
}

async function getCurrentUser(req, res) {
    try {
        const user = await authService.getUserProfile(req.user.userId);
        return res.status(200).json({
            user
        });
    } catch (error) {
        return res.status(error.statusCode || 500).json({
            message: error.message || "Something went wrong"
        });
    }
}

async function updateProfile(req, res) {
    try {
        const { name, currentPassword, newPassword, plan } = req.body;
        const updatedUser = await authService.updateUserProfile(req.user.userId, {
            name,
            currentPassword,
            newPassword,
            plan
        });

        return res.status(200).json({
            message: "Profile updated successfully",
            user: updatedUser
        });
    } catch (error) {
        return res.status(error.statusCode || 500).json({
            message: error.message || "Something went wrong"
        });
    }
}

module.exports = {
    registerUser,
    loginUser,
    getCurrentUser,
    updateProfile,
};
