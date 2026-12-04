const mongoose = require('mongoose')


const locationSchema = new mongoose.Schema({
    ip: {
        type: String,
        required: true
    },
    city: {
        type: String,
        required: true
    },
    state: {
        type: String,
        required: true
    },
    postal: {
        type: String,
        required: true
    },
    country: [{
        type: String,
        required: true
    }],
    languages: [{
        type: String,
        required: true
    }],
    continent: [{
        type: String,
        required: true
    }],
    location: [{
        type: String,
        required: true
    }],
}, {timestamps: true})

const location = mongoose.model('locations', locationSchema)

module.exports = location;