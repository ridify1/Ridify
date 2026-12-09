const mongoose = require('mongoose')

const notificationSchema = new mongoose.Schema({
    recipient: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "users",
        required: true
    },
    sender: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "users",
        required: true
    },
    title: {
        type: String,
        required: true
    },
    message: {
        type: String,
        required: true
    },
    type: {
        type: String,
        enum: [
            "inspection",
            "application",
            "service",
            "serviceApplication",
            "payment",
            "job",
            "system",
            "kyc",
            "property",
            "update",
            "rental",
            "user"
        ]
    },
    idType: {
        type: String,
        enum: ["propertyId", "jobId","userId", "serviceId", "paymentId", "systemId", "rentalId", "inspectionId", "applicationId", "serviceApplicationId", "kycId", "updateId"]
    },
    id: {
        type: mongoose.Schema.Types.ObjectId,
        refPath: "idType"
    },
    referenceId: {
    type: mongoose.Schema.Types.ObjectId
},

referenceType: {
    type: String
},
    isRead: {
        type: Boolean,
        default: false
    }
}, {timestamps: true})

const notification = mongoose.model('notifications', notificationSchema);

module.exports = notification