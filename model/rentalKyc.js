const mongoose = require('mongoose')

const rentalKycSchema = new mongoose.Schema({
    rentalOwnerId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'users',
        required: true
    },
    fullLegalName: {
        type: String,
        required: true,
        trim: true
    },
    phoneNumber: {
        type: Number,
        required: true,
        trim: true
    },
    email: {
        type: String,
        unique: true,
        required: true,
        trim: true
    },
    cityOrLocation: {
        type: String,
        required: true,
        trim: true
    },
    yearsInBusiness: {
        type: Number,
        required: true,
        trim: true
    },
    availability: {
        type: String,
        enum: ['availableImmediately', 'availableWithinAWeek', 'availableWithinAMonth', 'openToOffer' ],
        default: null
    },
    aboutYourWork: {
        type: String,
        required: true,
        trim: true
    },
    identification: {
        type: String,
        required: true
      },
    identificationPublicId: {
        type: String,
        required: true
    },
    selfie: {
        type: String,
        required: true
      },
    selfiePublicId: {
        type: String,
        required: true
    },
    kycVerified: {
        type: Boolean,
        default: false
    },
    verifiedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null
    },
    verifiedAt: {
        type: Date,
        default: null
    }
}, {timestamps: true})

const rentalKyc = mongoose.model('rentalKyc',rentalKycSchema);

module.exports = rentalKyc