// js/validator.js - Dito nakatutok ang lahat ng data checking rules

function isValidPhoneNumber(phone) {
    if (!phone) {
        return { valid: false, message: "Phone number is required." };
    }
    if (phone.length !== 11) {
        return { valid: false, message: "Phone number must be exactly 11 digits." };
    }
    if (!phone.startsWith('09')) {
        return { valid: false, message: "Philippine mobile number must start with '09'." };
    }
    return { valid: true };
}

function isValidPassword(password) {
    if (!password || password.length < 6) {
        return { valid: false, message: "Password must be at least 6 characters long." };
    }
    return { valid: true };
}
