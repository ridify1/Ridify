const mongoose = require('mongoose');

const rentalSchema = new mongoose.Schema({
    rentalOwnerId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'users',
        required: true
    },
    itemName: {
        type: String,
        required: true,
        trim: true
    },
    category: {
        type: String,
        enum: ['Electronics', 'Furniture', 'Vehicles', 'Tools', 'SportsEquipment', 'Appliances', 'Clothing', 'Books', 'Other'],
        required: true,
        trim: true
    },
    description: {
        type: String,
        required: true,
        trim: true
    },
    itemPhotos: [{
        type: String,
        required: true
    }],
    itemPhotosPublicId: [{
        type: String,
        required: true
    }],
    video: {
        type: [String],
        default: []
      },
    videoPublicId: {
        type: [String],
        default: []
    },
    location: {
        type: String,
        required: true,
        trim: true
    },
    rentalPrice: {
        type: Number,
        required: true
    },
    pricingDuration: {
        type: String,
        enum: ['hourly', 'daily', 'weekly', 'monthly', 'yearly'],
        required: true,
    },
    refundableSecurityDeposit: {
        type: Number,
        required: true
    },
    availableFrom: {
        type: Date,
        required: true
    },
    availableUntil: {
        type: Date,
        required: true
    },
    itemCondition: {
        type: String,
        enum: ['new', 'likeNew', 'good', 'fair', 'poor', 'excellent'],
        required: true
    },
    availableFor: {
        type: String,
        enum: ['pickup', 'delivery'],
        required: true
    },
    paymentRequirement: {
        type: String,
        enum: ['fullPaymentUpfront', 'partialPaymentUpfront', 'paymentAtPickup', 'paymentAtDelivery'],
        required: true
    },
    rentalRequirements: {
        type: String,
        trim: true
    },
    rentalTerms: {
        type: String,
        trim: true
    },
    isDeleted: {
        type: Boolean,
        default: false,
    }
}, {timestamps: true});

const rental = mongoose.model('Rentals', rentalSchema);

module.exports = rental;