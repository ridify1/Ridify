const express = require('express')
const kycModel = require('../model/rentalKyc')
const userModel = require('../model/user')
const cloudinary = require('../config/cloudinary')
const rental = require('../model/rental')
const fs = require('fs')
const mongoose = require('mongoose')
const { createNotification } = require("../services/notificationService");

exports.rentalKyc = async (req, res, next) => {
    try {
        const { id } = req.user;

        if (!id) {
            return next({
                message: "User not authenticated",
                statusCode: 401
            })
        }

        const existingKyc = await kycModel.findOne({ rentalOwnerId: id });
        
      if (existingKyc) {
      return next({
          message: existingKyc.kycVerified
              ? "KYC already verified for this user"
              : "KYC already submitted and pending verification",
          statusCode: 400
      });
  }

        const ALLOWED_ROLES = ['owner'];

        const checkRole = await userModel.findById(id);
        if (!checkRole) {
    return next({
        message: "User not found",
        statusCode: 404
    });
}

if (!ALLOWED_ROLES.includes(checkRole.role)) {
    return next({
        message: "Unauthorized: Only rental owners can submit KYC",
        statusCode: 403
    });
}
        const { fullLegalName, phoneNumber, email, cityOrLocation, yearsInBusiness, availability, aboutYourWork } = req.body;

        if (!fullLegalName || !phoneNumber || !email || !cityOrLocation || !yearsInBusiness || !availability || !aboutYourWork) {
            return next({
                message: "All fields are required",
                statusCode: 400
            })
        }

         if (!email || !email.includes('@') || !email.includes('.')) {
    return next({
        message: 'Input a valid Email Address',
        statusCode: 400
    });
}

        const idFiles = req.files?.identification || [];
const selfieFiles = req.files?.selfie || [];

if (!idFiles.length || !selfieFiles.length) {
    return next({
        message: "Identification and selfie images are required",
        statusCode: 400
    });
}

const uploadGroup = async (files) => {
    const urls = [];
    const publicIds = [];
    for (const file of files) {
        const result = await cloudinary.uploader.upload(file.path, {
            folder: 'Ridify/rentalKyc',
        });
        urls.push(result.secure_url);
        publicIds.push(result.public_id);
        fs.unlinkSync(file.path);
    }
    return { urls, publicIds };
};

const idUpload = await uploadGroup(idFiles);
const selfieUpload = await uploadGroup(selfieFiles);


        const rentalData = {
            rentalOwnerId: id,
            fullLegalName,
            phoneNumber,
            email,
            cityOrLocation,
            yearsInBusiness,
            availability,
            aboutYourWork,
            identification: idUpload.urls[0],
            identificationPublicId: idUpload.publicIds[0],
            selfie: selfieUpload.urls[0],
            selfiePublicId: selfieUpload.publicIds[0],
        };

        const kyc = await kycModel.create(rentalData);

        try {
            const admins = await userModel
                .find({ role: "admin" })
                .select("_id")
                .lean();

            await Promise.all(
                admins.map(admin =>
                    createNotification({
                        recipient: admin._id,
                        sender: id,
                        title: "New KYC Submission",
                        message: `${fullLegalName} submitted a new KYC application.`,
                        type: "kyc",
                        idType: "kycId",
                        id: kyc._id
                    })
                )
            );

        } catch (notifyError) {
            console.error(
                "Failed to create KYC notification:",
                notifyError.message
            );
        }

        res.status(201).json({
            message: "Rental KYC submitted successfully",
            data: kyc
        })

    } catch (error) {
        return next({
            message: error.message,
            statusCode: 500
        })
    }
}

exports.getRentalKyc = async (req, res, next) => {
    try {
        const { id } = req.user;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return next({
                message: "User not authenticated",
                statusCode: 401
            })
        }
        const kyc = await kycModel.findOne({ rentalOwnerId: id });
        
        if (!kyc) {
            return next({
                message: "KYC not found for this user",
                statusCode: 404
            })
        }

        if(kyc.rentalOwnerId.toString() !== id) {
            return next({
                message: "Unauthorized: You can only access your own KYC information",
                statusCode: 403
            })
        }
        res.status(200).json({
            message: "KYC found for this user",
            data: kyc
        })
    }catch (error) {
        return next({
            message: error.message,
            statusCode: 500
        })
    }
};

const RENTAL_POSTER_ROLES = ['owner'];
const RENTAL_CATEGORY = ['Electronics', 'Furniture', 'Vehicles', 'Tools', 'SportsEquipment', 'Appliances', 'Clothing', 'Books', 'Other'];
const DURATION = ['hourly', 'daily', 'weekly', 'monthly', 'yearly'];
const CONDITION = ['new', 'likeNew', 'good', 'fair', 'poor', 'excellent'];
const AVAILABLE_FOR = ['pickup', 'delivery'];
const PAYMENT_OPTION = ['fullPaymentUpfront', 'partialPaymentUpfront', 'paymentAtPickup', 'paymentAtDelivery'];

const cleanup = (files = []) => {
    files.forEach((f) => {
        try { fs.unlinkSync(f.path); } catch (_) {}
    });
};

const toNumber = (value) => Number(String(value).replace(/,/g, ''));

exports.postRentals = async (req, res, next) => {
    const itemPhotosFiles = Array.isArray(req.files) ? req.files : (req.files?.itemPhotos || []);
    const videoFiles = Array.isArray(req.files) ? [] : (req.files?.video || []);
    const allFiles = [...itemPhotosFiles, ...videoFiles];
    const uploaded = [];
    let rentalData = null;

    const uploadFiles = async (files, resourceType = 'image') => {
        const urls = [];
        const publicIds = [];
        for (const file of files) {
            const result = await cloudinary.uploader.upload(file.path, {
                folder: 'Ridify/RentalUpload',
                resource_type: resourceType
            });
            urls.push(result.secure_url);
            publicIds.push(result.public_id);
            uploaded.push({ publicId: result.public_id, resourceType });
        }
        return { urls, publicIds };
    };

    try {
        const { id } = req.user;

        if (!id || !mongoose.Types.ObjectId.isValid(id)) {
            return next({ message: 'User not authenticated', statusCode: 401 });
        }

        const poster = await userModel.findById(id).select('role fullName').lean();

        if (!poster) {
            return next({ message: 'User not found', statusCode: 404 });
        }

        if (!RENTAL_POSTER_ROLES.includes(poster.role)) {
            return next({ message: 'You are not permitted to perform this action', statusCode: 403 });
        }

        const kyc = await kycModel.findOne({ rentalOwnerId: id, kycVerified: true });

        if (!kyc) {
            return next({
                message: 'KYC not verified. Please complete your KYC verification before posting a rental.',
                statusCode: 403
            });
        }

        const {
            itemName, category, description, location, rentalPrice, pricingDuration,
            refundableSecurityDeposit, availableFrom, availableUntil, itemCondition,
            availableFor, paymentRequirement, rentalRequirements, rentalTerms
        } = req.body;

        if (!itemName || !category || !description || !location || !rentalPrice || !pricingDuration ||
            !refundableSecurityDeposit || !availableFrom || !availableUntil || !itemCondition ||
            !availableFor || !paymentRequirement) {
            return next({ message: 'All fields are required', statusCode: 400 });
        }

        const rentalValue = toNumber(rentalPrice);
        if (!Number.isFinite(rentalValue) || rentalValue <= 0) {
            return next({ message: 'Rental price must be a valid number, e.g. 2000000', statusCode: 400 });
        }

        const depositValue = toNumber(refundableSecurityDeposit);
        if (!Number.isFinite(depositValue) || depositValue <= 0) {
            return next({ message: 'Refundable security deposit must be a valid number, e.g. 2000000', statusCode: 400 });
        }

        if (!RENTAL_CATEGORY.includes(category)) {
            return next({ message: 'Invalid rental category', statusCode: 400 });
        }

        if (!DURATION.includes(pricingDuration)) {
            return next({ message: 'Invalid pricing duration', statusCode: 400 });
        }

        if (!CONDITION.includes(itemCondition)) {
            return next({ message: 'Invalid item condition', statusCode: 400 });
        }

        if (!AVAILABLE_FOR.includes(availableFor)) {
            return next({ message: 'Invalid availability option', statusCode: 400 });
        }

        if (!PAYMENT_OPTION.includes(paymentRequirement)) {
            return next({ message: 'Invalid payment requirement', statusCode: 400 });
        }

        if (itemPhotosFiles.length === 0) {
            return next({ message: 'At least one item photo is required', statusCode: 400 });
        }

        const fromDate = new Date(availableFrom);
        const untilDate = new Date(availableUntil);

        if (isNaN(fromDate.getTime()) || isNaN(untilDate.getTime())) {
            return next({ message: 'Available from and available until must be valid dates', statusCode: 400 });
        }

        const startOfToday = new Date();
        startOfToday.setHours(0, 0, 0, 0);

        if (fromDate < startOfToday) {
            return next({ message: 'Available from date cannot be in the past', statusCode: 400 });
        }

        if (untilDate < startOfToday) {
            return next({ message: 'Available until date cannot be in the past', statusCode: 400 });
        }

        if (fromDate >= untilDate) {
            return next({ message: 'Available from date must be earlier than available until date', statusCode: 400 });
        }

        const itemPhotosUpload = await uploadFiles(itemPhotosFiles, 'image');
        const videoUpload = await uploadFiles(videoFiles, 'video');

        rentalData = await rental.create({
            rentalOwnerId: id,
            itemName,
            category,
            description,
            location,
            rentalPrice: rentalValue,
            pricingDuration,
            refundableSecurityDeposit: depositValue,
            availableFrom: fromDate,
            availableUntil: untilDate,
            itemCondition,
            availableFor,
            paymentRequirement,
            rentalRequirements,
            rentalTerms,
            itemPhotos: itemPhotosUpload.urls,
            itemPhotosPublicId: itemPhotosUpload.publicIds,
            video: videoUpload.urls[0],
            videoPublicId: videoUpload.publicIds[0]
        });

        try {
            const recipients = await userModel
                .find({ role: { $in: ['rentalUser', 'admin'] } })
                .select('_id')
                .lean();

            await Promise.all(
                recipients.map((user) =>
                    createNotification({
                        recipient: user._id,
                        sender: id,
                        title: 'New Item Posted For Rent',
                        message: `${poster.fullName} posted a new item for rent: ${itemName}`,
                        type: 'rental',
                        idType: 'rentalId',
                        id: rentalData._id
                    })
                )
            );
        } catch (notifyError) {
            console.error('Failed to create rental notifications:', notifyError.message);
        }

        return res.status(201).json({
            message: 'Rental posted successfully',
            data: rentalData
        });

    } catch (error) {
        if (!rentalData) {
            await Promise.all(
                uploaded.map(({ publicId, resourceType }) =>
                    cloudinary.uploader
                        .destroy(publicId, { resource_type: resourceType })
                        .catch((err) => console.error('Cloudinary rollback failed:', err.message))
                )
            );
        }

        return next({
            message: error.message,
            statusCode: 500
        });
    } finally {
        cleanup(allFiles);
    }
};

exports.updateRental = async (req, res, next) => {
    const itemPhotosFiles = Array.isArray(req.files) ? req.files : (req.files?.itemPhotos || []);
    const videoFiles = Array.isArray(req.files) ? [] : (req.files?.video || []);
    const allFiles = [...itemPhotosFiles, ...videoFiles];
    const uploaded = [];
    let updatedRental = null;

    const uploadFiles = async (files, resourceType) => {
        const urls = [];
        const publicIds = [];
        for (const file of files) {
            const result = await cloudinary.uploader.upload(file.path, {
                folder: 'Ridify/RentalUpload',
                resource_type: resourceType
            });
            urls.push(result.secure_url);
            publicIds.push(result.public_id);
            uploaded.push({ publicId: result.public_id, resourceType });
        }
        return { urls, publicIds };
    };

    try {
        const { id } = req.user;

        if (!id || !mongoose.Types.ObjectId.isValid(id)) {
            return next({ message: 'User not authenticated', statusCode: 401 });
        }

        const { rentalId } = req.params;

        if (!rentalId || !mongoose.Types.ObjectId.isValid(rentalId)) {
            return next({ message: 'Invalid rental ID', statusCode: 400 });
        }

        const [rentalToUpdate, user] = await Promise.all([
            rental.findById(rentalId),
            userModel.findById(id).select('role').lean()
        ]);

        if (!rentalToUpdate) {
            return next({ message: 'Rental not found', statusCode: 404 });
        }

        if (!user) {
            return next({ message: 'User not found', statusCode: 404 });
        }

        const isAdmin = user.role === 'admin';
        const isOwner = rentalToUpdate.rentalOwnerId.toString() === id.toString();

        if (!isOwner && !isAdmin) {
            return next({
                message: 'Unauthorized: You can only update your own rental or you must be an admin',
                statusCode: 403
            });
        }

        if (!isAdmin) {
            const kyc = await kycModel.findOne({ rentalOwnerId: id, kycVerified: true });

            if (!kyc) {
                return next({
                    message: 'KYC not verified. Please complete your KYC verification before updating a rental.',
                    statusCode: 403
                });
            }
        }

        const {
            itemName, category, description, location, rentalPrice, pricingDuration,
            refundableSecurityDeposit, availableFrom, availableUntil, itemCondition,
            availableFor, paymentRequirement, rentalRequirements, rentalTerms
        } = req.body;

        const fieldsToUpdate = {
            itemName, category, description, location, rentalPrice, pricingDuration,
            refundableSecurityDeposit, availableFrom, availableUntil, itemCondition,
            availableFor, paymentRequirement, rentalRequirements, rentalTerms
        };

        const updateData = {};

        for (const [key, value] of Object.entries(fieldsToUpdate)) {
            if (value !== undefined && value !== null && value !== '') {
                updateData[key] = value;
            }
        }

        if (Object.keys(updateData).length === 0 && allFiles.length === 0) {
            return next({ message: 'No fields to update', statusCode: 400 });
        }

        if (updateData.rentalPrice !== undefined) {
            const value = toNumber(updateData.rentalPrice);
            if (!Number.isFinite(value) || value <= 0) {
                return next({ message: 'Rental price must be a valid number, e.g. 25000', statusCode: 400 });
            }
            updateData.rentalPrice = value;
        }

        if (updateData.refundableSecurityDeposit !== undefined) {
            const value = toNumber(updateData.refundableSecurityDeposit);
            if (!Number.isFinite(value) || value <= 0) {
                return next({ message: 'Refundable security deposit must be a valid number, e.g. 100000', statusCode: 400 });
            }
            updateData.refundableSecurityDeposit = value;
        }

        if (updateData.category !== undefined && !RENTAL_CATEGORY.includes(updateData.category)) {
            return next({ message: 'Invalid rental category', statusCode: 400 });
        }

        if (updateData.pricingDuration !== undefined && !DURATION.includes(updateData.pricingDuration)) {
            return next({ message: 'Invalid pricing duration', statusCode: 400 });
        }

        if (updateData.itemCondition !== undefined && !CONDITION.includes(updateData.itemCondition)) {
            return next({ message: 'Invalid item condition', statusCode: 400 });
        }

        if (updateData.availableFor !== undefined && !AVAILABLE_FOR.includes(updateData.availableFor)) {
            return next({ message: 'Invalid availability option', statusCode: 400 });
        }

        if (updateData.paymentRequirement !== undefined && !PAYMENT_OPTION.includes(updateData.paymentRequirement)) {
            return next({ message: 'Invalid payment requirement', statusCode: 400 });
        }

        const startOfToday = new Date();
        startOfToday.setHours(0, 0, 0, 0);

        if (updateData.availableFrom !== undefined) {
            const date = new Date(updateData.availableFrom);
            if (isNaN(date.getTime())) {
                return next({ message: 'Available from must be a valid date', statusCode: 400 });
            }
            if (date < startOfToday) {
                return next({ message: 'Available from date cannot be in the past', statusCode: 400 });
            }
            updateData.availableFrom = date;
        }

        if (updateData.availableUntil !== undefined) {
            const date = new Date(updateData.availableUntil);
            if (isNaN(date.getTime())) {
                return next({ message: 'Available until must be a valid date', statusCode: 400 });
            }
            if (date < startOfToday) {
                return next({ message: 'Available until date cannot be in the past', statusCode: 400 });
            }
            updateData.availableUntil = date;
        }

        const finalFrom = updateData.availableFrom || rentalToUpdate.availableFrom;
        const finalUntil = updateData.availableUntil || rentalToUpdate.availableUntil;

        if (finalFrom && finalUntil && new Date(finalFrom) >= new Date(finalUntil)) {
            return next({
                message: 'Available from date must be earlier than available until date',
                statusCode: 400
            });
        }

        let oldPhotoPublicIds = [];
        let oldVideoPublicIds = [];

        if (itemPhotosFiles.length > 0) {
            const photosUpload = await uploadFiles(itemPhotosFiles, 'image');
            oldPhotoPublicIds = [].concat(rentalToUpdate.itemPhotosPublicId || []);
            updateData.itemPhotos = photosUpload.urls;
            updateData.itemPhotosPublicId = photosUpload.publicIds;
        }

        if (videoFiles.length > 0) {
            const videoUpload = await uploadFiles(videoFiles, 'video');
            oldVideoPublicIds = [].concat(rentalToUpdate.videoPublicId || []);
            updateData.video = videoUpload.urls[0];
            updateData.videoPublicId = videoUpload.publicIds[0];
        }

        updatedRental = await rental.findByIdAndUpdate(rentalId, updateData, {
            new: true,
            runValidators: true
        });

        if (!updatedRental) {
            throw new Error('Failed to update rental');
        }

        for (const publicId of oldPhotoPublicIds) {
            try { await cloudinary.uploader.destroy(publicId, { resource_type: 'image' }); } catch (_) {}
        }

        for (const publicId of oldVideoPublicIds) {
            try { await cloudinary.uploader.destroy(publicId, { resource_type: 'video' }); } catch (_) {}
        }

        try {
            const recipients = await userModel
                .find({ role: { $in: ['rentalUser', 'admin'] } })
                .select('_id')
                .lean();

            await Promise.all(
                recipients.map((recipient) =>
                    createNotification({
                        recipient: recipient._id,
                        sender: id,
                        title: 'Rental Item Updated',
                        message: `Rental item updated: ${updatedRental.itemName}`,
                        type: 'rental',
                        idType: 'rentalId',
                        id: updatedRental._id
                    })
                )
            );
        } catch (notifyError) {
            console.error('Failed to create rental notifications:', notifyError.message);
        }

        return res.status(200).json({
            message: 'Rental updated successfully',
            data: updatedRental
        });

    } catch (error) {
        if (!updatedRental) {
            await Promise.all(
                uploaded.map(({ publicId, resourceType }) =>
                    cloudinary.uploader
                        .destroy(publicId, { resource_type: resourceType })
                        .catch((err) => console.error('Cloudinary rollback failed:', err.message))
                )
            );
        }

        return next({
            message: error.message,
            statusCode: 500
        });
    } finally {
        cleanup(allFiles);
    }
};

exports.getAllRentalsByOwner = async (req, res, next) => {
    try {
        const { id } = req.user;

        if (!id) {
            return next({
                message: "User not authenticated",
                statusCode: 401
            })
        }

        const { rentalOwnerId } = req.params;

        if (!rentalOwnerId || !mongoose.Types.ObjectId.isValid(rentalOwnerId)) {
            return next({
                message: "Invalid rental owner ID",
                statusCode: 400
            })
        }

        const page = Math.max(parseInt(req.query.page) || 1, 1);
const limit = Math.min(Math.max(parseInt(req.query.limit) || 20, 1), 50);
const skip = (page - 1) * limit;

const filter = { rentalOwnerId };

const [rentals, total] = await Promise.all([
    rental
        .find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
    rental.countDocuments(filter)
]);

return res.status(200).json({
    message: rentals.length ? 'Rentals found for this user' : 'No rentals to display',
    count: rentals.length,
    total,
    page,
    totalPages: Math.ceil(total / limit),
    data: rentals
});

    }catch (error){
        return next({
            message: error.message,
            statusCode: 500
        })
    }
}

exports.getRentalById = async (req, res, next) => {
    try {
        const { id } = req.user;

        if (!id || !mongoose.Types.ObjectId.isValid(id)) {
            return next({ message: 'User not authenticated', statusCode: 401 });
        }

        const { rentalId } = req.params;

        if (!rentalId || !mongoose.Types.ObjectId.isValid(rentalId)) {
            return next({ message: 'Invalid rental ID', statusCode: 400 });
        }

        const foundRental = await rental.findById(rentalId).lean();

        if (!foundRental) {
            return next({ message: 'Rental not found', statusCode: 404 });
        }

        return res.status(200).json({
            message: 'Rental found',
            data: foundRental
        });
    } catch (error) {
        return next({
            message: error.message,
            statusCode: 500
        });
    }
};

exports.getAllRentals = async (req, res, next) => {
    try {
        const { id } = req.user;

        if (!id || !mongoose.Types.ObjectId.isValid(id)) {
            return next({ message: 'User not authenticated', statusCode: 401 });
        }

        const page = Math.max(parseInt(req.query.page) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit) || 20, 1), 50);
        const skip = (page - 1) * limit;

        const [rentals, total] = await Promise.all([
            rental
                .find()
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),
            rental.countDocuments()
        ]);

        return res.status(200).json({
            message: rentals.length ? 'Rentals retrieved successfully' : 'No rentals to display',
            count: rentals.length,
            total,
            page,
            totalPages: Math.ceil(total / limit),
            data: rentals
        });
    } catch (error) {
        return next({
            message: error.message,
            statusCode: 500
        });
    }
};

exports.deleteRental = async (req, res, next) => {
    try {
        const { id } = req.user;

        if (!id || !mongoose.Types.ObjectId.isValid(id)) {
            return next({ message: 'User not authenticated', statusCode: 401 });
        }

        const { rentalId } = req.params;

        if (!rentalId || !mongoose.Types.ObjectId.isValid(rentalId)) {
            return next({ message: 'Invalid rental ID', statusCode: 400 });
        }

        const [rentalToDelete, user] = await Promise.all([
            rental.findOne({ _id: rentalId, isDeleted: { $ne: true } }),
            userModel.findById(id).select('role fullName').lean()
        ]);

        if (!rentalToDelete) {
            return next({ message: 'Rental not found', statusCode: 404 });
        }

        if (!user) {
            return next({ message: 'User not found', statusCode: 404 });
        }

        const isOwner = rentalToDelete.rentalOwnerId.toString() === id.toString();
        const isAdmin = user.role === 'admin'; 

        if (!isOwner && !isAdmin) {
            return next({
                message: 'Unauthorized: You can only delete your own rental',
                statusCode: 403
            });
        }

        rentalToDelete.isDeleted = true;
        await rentalToDelete.save();

        try {
            const recipients = await userModel
                .find({ role: { $in: ['rentalUser', 'admin'] } })
                .select('_id')
                .lean();

            await Promise.all(
                recipients.map((recipient) =>
                    createNotification({
                        recipient: recipient._id,
                        sender: id,
                        title: 'Rental Item Deleted',
                        message: `${user.fullName} deleted a rental item: ${rentalToDelete.itemName}`,
                        type: 'rental',
                        idType: 'rentalId',
                        id: rentalToDelete._id
                    })
                )
            );
        } catch (notifyError) {
            console.error('Failed to create rental notifications:', notifyError.message);
        }

        return res.status(200).json({
            message: 'Rental deleted successfully'
        });
    } catch (error) {
        return next({
            message: error.message,
            statusCode: 500
        });
    }
};