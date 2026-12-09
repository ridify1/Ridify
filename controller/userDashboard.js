const userModel = require('../model/user')
const propertyModel = require('../model/propertyUpload')
const jobModel = require('../model/postJob')
const artisanModel = require('../model/service')
const serviceModel = require('../model/service')
const express = require('express')
const mongoose = require('mongoose')

const getProperties = async () => {
    return await propertyModel.findAll({
        include: [
            {
                model: userModel,
                as: "landlord",
                attributes: [
                    "id",
                    "firstName",
                    "lastName",
                    "profileImage"
                ]
            }
        ]
    });
};

const getJobs = async () => {
    return await jobModel.findAll({
        include: [
            {
                model: artisanModel,
                as: "artisan",
                attributes: [
                    "id",
                    "firstName",
                    "lastName",
                    "profileImage",
                    "primaryTrade",
                    "cityOrLocation"
                ]
            }
        ]
    });
};

const getArtisans = async () => {
    return artisanModel.find().sort({ createdAt: -1 }).lean();
}

exports.dashboard = async (req, res, next) => {
    try {
        const { id } = req.user;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return next({ message: 'Invalid User ID', statusCode: 400 });
        }

        const user = await userModel.findById(id).lean();

        if (!user) {
            return next({ 
                message: 'User not found', 
                statusCode: 404 });
        }

        switch (user.searchingFor) {
            case 'findAHome': {
                const properties = await getProperties();
                const jobs = await getJobs();
                const artisans = await getArtisans();
                return res.status(200).json({
                    message: 'Home dashboard retrieved successfully',
                    type: 'findAHome',
                    count: properties.length,
                    data: {properties,jobs, artisans}
                });
            }

            case 'findWork': {
                const jobs = await getJobs();
                const artisans = await getArtisans();
                const properties = await getProperties();
                return res.status(200).json({
                    message: 'Work dashboard retrieved successfully',
                    type: 'findWork',
                    count: jobs.length,
                    data: {jobs, artisans, properties}
                });
            }

            default:
                return next({
                    message: 'Invalid or missing searchingFor value',
                    statusCode: 400
                });
        }
    } catch (error) {
        return next({ 
            message: error.message, 
            statusCode: 500 });
    }
};

const PROPERTY_CATEGORIES = ['apartment', 'studio', 'serviced', 'shop']; 

exports.getPropertiesByCategory = async (req, res, next) => {
    try {
        const { id } = req.user;
        
        if (!id || !mongoose.Types.ObjectId.isValid(id)) {
            return next({ message: 'Invalid User ID', statusCode: 400 });
        }
        
        const category = String(req.query.category || '').trim().toLowerCase();
        
        if (!category) {
            return next({ message: 'Select one category', statusCode: 400 });
        }
        
        if (!PROPERTY_CATEGORIES.includes(category)) {
            return next({
                message: `Category must be one of: ${PROPERTY_CATEGORIES.join(', ')}`,
                statusCode: 400
            });
        }
        
        const page = Math.max(parseInt(req.query.page) || 1, 1);
        const limit = Math.min(parseInt(req.query.limit) || 20, 50);
        const skip = (page - 1) * limit;
        
        const filter = {
            category,
            archive: { $ne: true },
            isDeleted: { $ne: true }
        };
        
        const [properties, total] = await Promise.all([
            propertyModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
            propertyModel.countDocuments(filter)
        ]);
        
        return res.status(200).json({
            message: 'Properties retrieved successfully',
            count: properties.length,
            total,
            page,
            totalPages: Math.ceil(total / limit),
            data: properties
        });
    } catch (error) {
        return next({ message: error.message, statusCode: 500 });
    }
};

exports.getPropertiesByLocation = async (req, res, next) => {
    try {
        const { id } = req.user;
        
        if (!id || !mongoose.Types.ObjectId.isValid(id)) {
            return next({ message: 'Invalid User ID', statusCode: 400 });
        }
        
        const cityOrStateOrName = String(req.query.cityOrStateOrName || '').trim().toLowerCase();
        
        if (!cityOrStateOrName) {
            return next({ message: 'Provide a city, state, or name', statusCode: 400 });
        }
        
        const page = Math.max(parseInt(req.query.page) || 1, 1);
        const limit = Math.min(parseInt(req.query.limit) || 20, 50);
        const skip = (page - 1) * limit;
        
        const filter = {
            $or: [
                {
                    city: {
                        $regex: `^${cityOrStateOrName}$`,
                        $options: "i"
                    }
                },
                {
                    state: {
                        $regex: `^${cityOrStateOrName}$`,
                        $options: "i"
                    }
                },
                {
                    fullName: {
                        $regex: `^${cityOrStateOrName}$`,
                        $options: "i"
                    }
                }
            ],
            archive: { $ne: true },
            isDeleted: { $ne: true }
        };
        
        const [properties, total] = await Promise.all([
            propertyModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
            propertyModel.countDocuments(filter)
        ]);
        
        return res.status(200).json({
            message: 'Properties retrieved successfully',
            count: properties.length,
            total,
            page,
            totalPages: Math.ceil(total / limit),
            data: properties
        });
    } catch (error) {
        return next({ message: error.message, statusCode: 500 });
    }
};

const ARTISAN_CATEGORIES = ['Electrician', 'Plumber', 'Painter', 'HVAC', 'Carpenter', 'Curlinary', 'Security', 'welder', 'mechanic', 'cleaner', 'tailor/fashionDesigner', 'otherSkilledWork', 'null']; 
const PUBLIC_FIELDS = 'fullName image categoryForArtisan roleForJob city state createdAt';

exports.getArtisansByCategory = async (req, res, next) => {
    try {
        const { id } = req.user;

        if (!id || !mongoose.Types.ObjectId.isValid(id)) {
            return next({ message: 'Invalid User ID', statusCode: 400 });
        }

        const categoryForArtisan = String(req.query.categoryForArtisan || '').trim();

        if (!categoryForArtisan) {
            return next({ message: 'Select one category', statusCode: 400 });
        }

        if (!ARTISAN_CATEGORIES.includes(categoryForArtisan)) {
            return next({
                message: `Category must be one of: ${ARTISAN_CATEGORIES.join(', ')}`,
                statusCode: 400
            });
        }

        const page = Math.max(parseInt(req.query.page) || 1, 1);
        const limit = Math.min(parseInt(req.query.limit) || 20, 50);
        const skip = (page - 1) * limit;

        const filter = {
            categoryForArtisan,
            archive: { $ne: true },
            isDeleted: { $ne: true }
        };

        const USER_FIELDS = 'fullName email phoneNumber categoryForArtisan createdAt';
        const KYC_FIELDS = 'artisanId selfie yearsOfExperience aboutYourWork availability primaryTrade cityOrLocation';

        const [artisans, total] = await Promise.all([
            userModel.find(filter).select(USER_FIELDS).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
            userModel.countDocuments(filter)
        ]);

        const kycs = await artisanModel
            .find({ artisanId: { $in: artisans.map((a) => a._id) } })
            .select(KYC_FIELDS)
            .lean();

        const services = await serviceModel
            .find({ artisanId: { $in: artisans.map((a) => a._id) }, isDeleted: { $ne: true } })
            .select('-photosPublicIds -videoPublicId')
            .lean();

        const serviceMap = new Map();
        for (const s of services) {
            const key = String(s.artisanId);
            if (!serviceMap.has(key)) serviceMap.set(key, []);
            serviceMap.get(key).push(s);
        }

        const kycMap = new Map(kycs.map((k) => [String(k.artisanId), k]));

        const data = artisans.map((a) => {
            const key = String(a._id);
            const { artisanId, ...profile } = kycMap.get(key) || {};
            return {
                ...a,
                ...profile,
                services: serviceMap.get(key) || []
            };
        });

        return res.status(200).json({
            message: 'Artisans retrieved successfully',
            count: data.length,
            total,
            page,
            totalPages: Math.ceil(total / limit),
            data
        });

    } catch (error) {
        return next({ message: error.message, statusCode: 500 });
    }
};

exports.getArtisansByLocation = async (req, res, next) => {
    try {
        const { id } = req.user;
        
        if (!id || !mongoose.Types.ObjectId.isValid(id)) {
            return next({ message: 'Invalid User ID', statusCode: 400 });
        }
        
        const cityState = String(req.query.cityState || '').trim().toLowerCase();
        
        if (!cityState) {
            return next({ message: 'Provide a city or a State', statusCode: 400 });
        }
        
        const page = Math.max(parseInt(req.query.page) || 1, 1);
        const limit = Math.min(parseInt(req.query.limit) || 20, 50);
        const skip = (page - 1) * limit;
        
        const filter = {
            $or: [
                {
                    cityState: {
                        $regex: `^${cityState}$`,
                        $options: "i"
                    }
                },
                {
                    area: {
                        $regex: `^${cityState}$`,
                        $options: "i"
                    }
                }
            ],
        };
        
        const [matched, total] = await Promise.all([
    serviceModel.find({ ...filter, isDeleted: { $ne: true } })
        .select('-photosPublicIds -videoPublicId')
        .sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    serviceModel.countDocuments({ ...filter, isDeleted: { $ne: true } })
]);

const artisanIds = [...new Set(matched.map((s) => String(s.artisanId)))];

const users = await userModel
    .find({ _id: { $in: artisanIds } })
    .select('fullName email phoneNumber categoryForArtisan createdAt')
    .lean();

const serviceMap = new Map();
for (const s of matched) {
    const key = String(s.artisanId);
    if (!serviceMap.has(key)) serviceMap.set(key, []);
    serviceMap.get(key).push(s);
}

const data = users.map((u) => ({
    ...u,
    services: serviceMap.get(String(u._id)) || []
}));

return res.status(200).json({
    message: 'Artisans retrieved successfully',
    count: data.length,
    total,
    page,
    totalPages: Math.ceil(total / limit),
    data
});

    } catch (error) {
        return next({ message: error.message, statusCode: 500 });
    }
};

exports.getPropertiesByLocationAndCategory = async (req, res, next) => {
    try {
        const { id } = req.user;

        if (!id || !mongoose.Types.ObjectId.isValid(id)) {
            return next({
                message: "Invalid User ID",
                statusCode: 400
            });
        }

        const cityOrStateOrName = String(req.query.cityOrStateOrName || "").trim();
        const category = String(req.query.category || "").trim();

        if (!cityOrStateOrName || !category) {
            return next({
                message: "Provide a city, state or name and a category",
                statusCode: 400
            });
        }

        const page = Math.max(parseInt(req.query.page) || 1, 1);
        const limit = Math.min(parseInt(req.query.limit) || 20, 50);
        const skip = (page - 1) * limit;

        const filter = {
            category,
            $or: [
                {
                    city: {
                        $regex: cityOrStateOrName,
                        $options: "i"
                    }
                },
                {
                    state: {
                        $regex: cityOrStateOrName,
                        $options: "i"
                    }
                },
                {
                    fullName: {
                        $regex: cityOrStateOrName,
                        $options: "i"
                    }
                }
            ],
            isDeleted: { $ne: true }
        };

        const [properties, total] = await Promise.all([
            propertyModel
                .find(filter)
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),

            propertyModel.countDocuments(filter)
        ]);

        return res.status(200).json({
            message: "Properties retrieved successfully",
            count: properties.length,
            total,
            page,
            totalPages: Math.ceil(total / limit),
            data: properties
        });

    } catch (error) {
        return next({
            message: error.message,
            statusCode: 500
        });
    }
};
