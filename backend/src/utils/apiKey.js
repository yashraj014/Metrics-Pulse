const crypto = require('crypto')

function generateApiKey(){
    const randomPart = crypto.randomBytes(32).toString("hex");

    const raw_key = `mp_live_${randomPart}`;

    return raw_key;
}

function hashApiKey(rawKey){
    return crypto
    .createHash("sha256")
    .update(rawKey)
    .digest("hex");
}

module.exports = {
    generateApiKey,
    hashApiKey,
}