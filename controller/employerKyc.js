const express = require('express')
const kycModel = require('../model/employerKyc')
const userModel = require('../model/user')
const postJobModel = require('../model/postJob')
const applyJobModel = require('../model/jobApply')
const notificationModel = require('../model/notification')
const employerModel = require('../model/employerKyc')
const agencyModel = require('../model/jobAgencyKyc')
const cloudinary = require('../config/cloudinary')
const fs = require('fs')
const mongoose = require('mongoose')
const validator = require('validator');
const { createNotification } = require("../services/notificationService");


const COMPANY_ROLES = ['ownerFounder', 'director', 'hrmanager', 'recruiter'];
const COMPANY_TYPES = ['limitedCompany', 'publicLimitedCompany', 'registeredBusinessName', 'soleProprietor', 'partnership', 'ngoOrNonProfit', 'governmentAgency', 'recruitmentOrJobAgency'];
const INDUSTRIES = ['constructionAndCivilEngineering', 'realEstateAndPropertyManagement', 'homeAndRepairServices', 'electricalPlumbingAndHvac', 'manufacturing', 'logisticsAndTransport', 'hospitalityHotelsAndRestaurants', 'retailAndEcommerce', 'technologyAndSoftware', 'telecommunications', 'bankingFinanceAndInsurance', 'oilGasEnergy', 'agricultureAndFoodProcessing', 'healthcareAndPharmaceuticals', 'educationAndTraining', 'mediaAdvertisingAndEntertainment', 'securityServices', 'cleaningAndFacilitiesManagement', 'legalAccountingAndConsulting', 'staffAndRecruitment', 'other'];
const ALLOWED_ROLES = ['employer', 'hr'];

const str = (value) => String(value ?? '').trim();

const isHttpUrl = (value) => {
    try {
        const { protocol } = new URL(value);
        return protocol === 'http:' || protocol === 'https:';
    } catch (_) {
        return false;
    }
};

const removeTempFiles = (files) => {
    for (const file of files) {
        try {
            if (file?.path && fs.existsSync(file.path)) fs.unlinkSync(file.path);
        } catch (err) {
            console.error('Temp file cleanup failed:', err.message);
        }
    }
};

exports.employerKyc = async (req, res, next) => {
    const allFiles = Object.values(req.files || {}).flat();
    const uploaded = []; // for rollback if saving fails

    const uploadOne = async (file) => {
        if (!file) return {};
        const result = await cloudinary.uploader.upload(file.path, {
            folder: 'Ridify/employerKyc',
            resource_type: 'auto'
        });
        uploaded.push({ publicId: result.public_id, resourceType: result.resource_type });
        return { url: result.secure_url, publicId: result.public_id };
    };

    try {
        const { id } = req.user;

        if (!id || !mongoose.Types.ObjectId.isValid(id)) {
            return next({ message: 'User not authenticated', statusCode: 401 });
        }

        const user = await userModel.findById(id).select('role').lean();

        if (!user) {
            return next({ message: 'User not found', statusCode: 404 });
        }

        if (!ALLOWED_ROLES.includes(user.role)) {
            return next({ message: 'Unauthorized: Only employers can submit KYC', statusCode: 403 });
        }

        const existingKyc = await kycModel.findOne({ employerId: id }).select('kycVerified').lean();

        if (existingKyc) {
            return next({
                message: existingKyc.kycVerified
                    ? 'KYC already verified for this user'
                    : 'KYC already submitted and pending verification',
                statusCode: 400
            });
        }

        const body = req.body || {};
        const fullLegalName = str(body.fullLegalName);
        const jobTitle = str(body.jobTitle);
        const roleInCompany = str(body.roleInCompany);
        const companyEmail = str(body.companyEmail).toLowerCase();
        const phoneNumber = str(body.phoneNumber);
        const companyName = str(body.companyName);
        const companyType = str(body.companyType);
        const industry = str(body.industry);
        const aboutTheCompany = str(body.aboutTheCompany);
        const registrationNumber = str(body.registrationNumber);
        const taxId = str(body.taxId);
        const officeAddress = str(body.officeAddress);
        const city = str(body.city);
        const state = str(body.state);
        const country = str(body.country);
        const organizationSize = str(body.organizationSize);
        const whatDoYouHireFor = str(body.whatDoYouHireFor);
        const yearFounded = str(body.yearFounded);

        const links = {
            companyWebsite: str(body.companyWebsite),
            linkedIn: str(body.linkedIn),
            instagram: str(body.instagram),
            xTwitter: str(body.xTwitter)
        };

        if (!fullLegalName || !jobTitle || !roleInCompany || !companyEmail || !phoneNumber ||
            !companyName || !companyType || !industry || !aboutTheCompany || !registrationNumber ||
            !organizationSize || !officeAddress || !city || !state || !country) {
            return next({ message: 'All fields are required', statusCode: 400 });
        }

        if (!validator.isEmail(companyEmail)) {
            return next({ message: 'Input a valid Email Address', statusCode: 400 });
        }

        if (!COMPANY_ROLES.includes(roleInCompany)) {
            return next({ message: `Role in company must be one of: ${COMPANY_ROLES.join(', ')}`, statusCode: 400 });
        }

        if (!COMPANY_TYPES.includes(companyType)) {
            return next({ message: `Company type must be one of: ${COMPANY_TYPES.join(', ')}`, statusCode: 400 });
        }

        if (!INDUSTRIES.includes(industry)) {
            return next({ message: `Industry must be one of: ${INDUSTRIES.join(', ')}`, statusCode: 400 });
        }

        if (yearFounded) {
            const year = Number(yearFounded);
            if (!Number.isInteger(year) || year < 1800 || year > new Date().getFullYear()) {
                return next({ message: 'Year founded must be a valid year', statusCode: 400 });
            }
        }

        for (const [field, value] of Object.entries(links)) {
            if (value && !isHttpUrl(value)) {
                return next({ message: `${field} must be a valid http or https URL.`, statusCode: 400 });
            }
        }

        const idFile = req.files?.identification?.[0];
        const selfieFile = req.files?.selfie?.[0];
        const businessDocumentFile = req.files?.businessDocument?.[0];
        const companyLogoFile = req.files?.companyLogo?.[0];
        const proofOfAddressFile = req.files?.proofOfAddress?.[0];

        if (!idFile || !selfieFile || !businessDocumentFile) {
            return next({
                message: 'Identification, business registration document and selfie images are required',
                statusCode: 400
            });
        }

        const idUpload = await uploadOne(idFile);
        const selfieUpload = await uploadOne(selfieFile);
        const businessDocumentUpload = await uploadOne(businessDocumentFile);
        const companyLogoUpload = await uploadOne(companyLogoFile);
        const proofOfAddressUpload = await uploadOne(proofOfAddressFile);

        const kyc = await kycModel.create({
            employerId: id,
            fullLegalName,
            jobTitle,
            roleInCompany,
            companyEmail,
            phoneNumber,
            companyName,
            companyType,
            industry,
            aboutTheCompany,
            registrationNumber,
            taxId: taxId || undefined,
            officeAddress,
            city,
            state,
            country,
            organizationSize,
            whatDoYouHireFor: whatDoYouHireFor || undefined,
            yearFounded: yearFounded ? Number(yearFounded) : undefined,
            ...Object.fromEntries(Object.entries(links).filter(([, v]) => v)),
            identification: idUpload.url,
            identificationPublicId: idUpload.publicId,
            selfie: selfieUpload.url,
            selfiePublicId: selfieUpload.publicId,
            businessDocument: businessDocumentUpload.url,
            businessDocumentPublicId: businessDocumentUpload.publicId,
            companyLogo: companyLogoUpload.url,
            companyLogoPublicId: companyLogoUpload.publicId,
            proofOfAddress: proofOfAddressUpload.url,
            proofOfAddressPublicId: proofOfAddressUpload.publicId
        });

        uploaded.length = 0; // saved, so don't delete anything in the catch

        // Notify admins. A failure here must not turn a successful submission into an error.
        try {
            const admins = await userModel.find({ role: 'admin' }).select('_id').lean();
            await Promise.all(
                admins.map((admin) =>
                    createNotification({
                        recipient: admin._id,
                        sender: id,
                        title: 'New KYC Submission',
                        message: `${fullLegalName} submitted a new KYC application.`,
                        type: 'kyc',
                        idType: 'kycId',
                        id: kyc._id
                    })
                )
            );
        } catch (notifyError) {
            console.error('Failed to create KYC notification:', notifyError.message);
        }

        // Leave the Cloudinary public IDs out of the response
        const data = Object.fromEntries(
            Object.entries(kyc.toObject()).filter(([key]) => !key.endsWith('PublicId') && key !== '__v')
        );

        return res.status(201).json({
            message: 'Employer KYC submitted successfully',
            data
        });
    } catch (error) {
        await Promise.all(
            uploaded.map((u) =>
                cloudinary.uploader.destroy(u.publicId, { resource_type: u.resourceType }).catch(() => {})
            )
        );

        if (error.code === 11000) {
            return next({ message: 'KYC already submitted for this user', statusCode: 400 });
        }
        return next({ message: error.message, statusCode: 500 });
    } finally {
        removeTempFiles(allFiles);
    }
};

exports.getEmployerKyc = async (req, res, next) => {
    try {
        const { id } = req.user;

        if (!id) {
            return next({
                message: "User not authenticated",
                statusCode: 401
            })
        }
        const kyc = await kycModel.findOne({ employerId: id });
        
        if (!kyc) {
            return next({
                message: "KYC not found for this user",
                statusCode: 404
            })
        }

        if( kyc.employerId.toString() !== id) {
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
}

const JOB_POSTER_ROLES = ['hr', 'employer', 'jobAgent']; 

const removeTempFile = (file) => {
    try {
        if (file?.path && fs.existsSync(file.path)) fs.unlinkSync(file.path);
    } catch (err) {
        console.error('Temp file cleanup failed:', err.message);
    }
};

exports.postJob = async (req, res, next) => {
    let uploadedPublicId = null;

    try {
        const { id } = req.user;

        if (!id || !mongoose.Types.ObjectId.isValid(id)) {
            return next({ message: 'Unauthorised', statusCode: 401 });
        }

        const jobTitle = String(req.body?.jobTitle || '').trim();
        const aboutJob = String(req.body?.aboutJob || '').trim();
        const description = String(req.body?.description || '').trim();
        const qualification = String(req.body?.qualification || '').trim();
        const experience = String(req.body?.experience || '').trim();

        if (!jobTitle || !aboutJob || !description || !qualification || !experience) {
            return next({ message: 'Please fill all the fields', statusCode: 400 });
        }

        const poster = await userModel.findById(id).select('role fullName').lean();

        if (!poster) {
            return next({ message: 'User not found', statusCode: 404 });
        }

        if (!JOB_POSTER_ROLES.includes(poster.role)) {
            return next({
                message: 'You are not permitted to perform this action',
                statusCode: 403
            });
        }

        let image;
        let imagePublicId;

        if (req.file) {
            const result = await cloudinary.uploader.upload(req.file.path, {
                folder: 'Ridify/postJob'
            });
            image = result.secure_url;
            imagePublicId = result.public_id;
            uploadedPublicId = result.public_id;
        }

        const job = await postJobModel.create({
            posterId: id,
            jobTitle,
            aboutJob,
            description,
            qualification,
            experience,
            ...(image ? { image, imagePublicId } : {})
        });

        uploadedPublicId = null; 

        try {
            const recipients = await userModel
            .find({
                role: { $in: ["jobSeeker", "admin"] }
            })
            .select("_id")
            .lean();

        await Promise.all(
            recipients.map((user) =>
                createNotification({
                    recipient: user._id,
                    sender: id,
                    title: "New Job Alert",
                    message: `${poster.fullName} posted a new job: ${jobTitle}`,
                    type: "job",
                    idType: "jobId",
                    id: job._id
                })
            )
        );
        } catch (notifyError) {
            console.error('Failed to create job notifications:', notifyError.message);
        }

        const { imagePublicId: _omit, ...safeJob } = job.toObject();

        const created = safeJob.createdAt

        return res.status(201).json({
            message: 'Job posted successfully',
            data: {
                job: safeJob
            }
        });
    } catch (error) {
        if (uploadedPublicId) {
            await cloudinary.uploader.destroy(uploadedPublicId).catch(() => {});
        }
        return next({ message: error.message, statusCode: 500 });
    } finally {
        removeTempFile(req.file);
    }
};

exports.getAllJobs = async (req, res, next) => {
    try {
        const { id } = req.user;

        if (!id || !mongoose.Types.ObjectId.isValid(id)) {
            return next({ message: 'Invalid Id', statusCode: 401 });
        }

        const { posterId } =req.params;

        if (!posterId || !mongoose.Types.ObjectId.isValid(posterId)) {
            return next({ message: 'Invalid Poster Id', statusCode: 400 });
        }

        const jobs = await postJobModel
            .find({ posterId })
            .select("jobTitle aboutJob image imagePublicId")
            .sort({ createdAt: -1 })
            .lean();

        return res.status(200).json({
            message: jobs.length === 0
                ? 'No jobs to display'
                : 'Jobs retrieved successfully',
            count: jobs.length,
            data: jobs
        });
    } catch (error) {
        return next({ message: error.message, statusCode: 500 });
    }
};

exports.getJob = async (req, res, next) => {
    try {
        const { id } = req.user;

        if (!id || !mongoose.Types.ObjectId.isValid(id)) {
            return next({ message: 'Invalid Id', statusCode: 401 });
        }

        const { jobId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(jobId)) {
            return next({ message: 'Invalid job ID', statusCode: 400 });
        }
        
        const job = await postJobModel
            .findOne({ _id: jobId, posterId: id })
            .lean()
            // .select("jobTitle aboutJob image imagePublicId")

        if (!job) {
            return next({ message: 'Job not found', statusCode: 404 });
        }

        const img = job?.image;

        const applicants = await applyJobModel
            .find({ jobId })
            .select('-cvPublicId -coverLetterPublicId')
            .sort({ createdAt: -1 })
            .lean();

        return res.status(200).json({
            message: applicants.length === 0
                ? 'No applicants for this job'
                : 'Applicants retrieved successfully',
            count: applicants.length,
            data: {
                job,
                applicants
            }
        });
    } catch (error) {
        return next({ message: error.message, statusCode: 500 });
    }
};

const JOB_STATUSES = ['open', 'closed', 'paused']; 

exports.changeStatus = async (req, res, next) => {
    try {
        const { id } = req.user;

        if (!id || !mongoose.Types.ObjectId.isValid(id)) {
            return next({ message: 'Invalid User Id', statusCode: 401 });
        }

        const { jobId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(jobId)) {
            return next({ message: 'Invalid Job Id', statusCode: 400 });
        }

        const statusInput = String(req.body.status || '').trim();

        if (!statusInput) {
            return next({ message: 'Status is required', statusCode: 400 });
        }

        const status = JOB_STATUSES.find(
            (s) => s.toLowerCase() === statusInput.toLowerCase()
        );

        if (!status) {
            return next({
                message: `Status must be one of: ${JOB_STATUSES.join(', ')}`,
                statusCode: 400
            });
        }

        const job = await postJobModel.findOneAndUpdate(
            { _id: jobId, posterId: id },
            { status },
            { new: true, runValidators: true }
        ).lean();

        if (!job) {
            return next({ message: 'Job not found or not posted by you', statusCode: 404 });
        }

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
                    console.error('Failed to create KYC notification:', notifyError.message);
                }


        return res.status(200).json({
            message: 'Status updated successfully',
            data: job
        });
    } catch (error) {
        return next({ message: error.message, statusCode: 500 });
    }
};

exports.deleteJob = async (req, res, next) => {
    try {
        const { id } = req.user;

        if (!id || !mongoose.Types.ObjectId.isValid(id)) {
            return next({ message: 'Invalid user ID', statusCode: 401 });
        }

        const { jobId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(jobId)) {
            return next({ message: 'Invalid job ID', statusCode: 400 });
        }

        const deletedJob = await postJobModel.findOneAndUpdate(
            { _id: jobId, posterId: id, isDeleted: { $ne: true } },
            { isDeleted: true },
            { new: true }
        );

        const check = await userModel.findById(id)

        if (!deletedJob) {
            return next({ message: 'Job not found or not posted by you', statusCode: 404 });
        }

        try {
                            const admins = await userModel.find({ role: 'admin' }).select('_id').lean();
                            await Promise.all(
                                admins.map((a) => 
                                    createNotification({
                                    recipient: a._id,
                                    sender: id,
                                    title: 'New Job deletion',
                                    message: `${check.fullName} deleted a job.`,
                                    type: 'job',
                                    idType: 'jobId',
                                    id: deletedJob._id
                                }))
                            )
                        } catch (notifyError) {
                            console.error('Failed to create Job notification:', notifyError.message);
                        }


        return res.status(200).json({
            message: 'Job deleted successfully',
            data: {
                _id: deletedJob._id,
                posterId: deletedJob.posterId,
                jobTitle: deletedJob.jobTitle
            }
        });
    } catch (error) {
        return next({ message: error.message, statusCode: 500 });
    }
};

// const removeTempFiles = (files) => {
//     for (const file of files) {
//         try {
//             if (file?.path && fs.existsSync(file.path)) fs.unlinkSync(file.path);
//         } catch (err) {
//             console.error('Temp file cleanup failed:', err.message);
//         }
//     }
// };

exports.applyJob = async (req, res, next) => {
    const cvFiles = req.files?.cv || [];
    const coverLetterFiles = req.files?.coverLetter || [];
    const tempFiles = [...cvFiles, ...coverLetterFiles];

    try {
        const { id } = req.user;

        if (!id || !mongoose.Types.ObjectId.isValid(id)) {
            return next({ message: 'Invalid User Id', statusCode: 401 });
        }

        const { jobId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(jobId)) {
            return next({ message: 'Invalid job ID', statusCode: 400 });
        }

        const fullname = String(req.body?.fullname || '').trim();
        const email = String(req.body?.email || '').trim().toLowerCase();
        const description = String(req.body?.description || '').trim().slice(0, 1000);

        if (!fullname || !email) {
            return next({ message: 'Fullname and email are required', statusCode: 400 });
        }

        if (!validator.isEmail(email)) {
            return next({ message: 'Input a valid Email Address', statusCode: 400 });
        }

        if (!cvFiles.length || !coverLetterFiles.length) {
            return next({ message: 'CV and Cover Letter required', statusCode: 400 });
        }

        const job = await postJobModel.findOne({ _id: jobId, isDeleted: { $ne: true } });

        if (!job) {
            return next({ message: 'Job not found', statusCode: 404 });
        }

        if (job.status !== 'open') {
            return next({ message: 'Job is not open for applications', statusCode: 400 });
        }

        if (String(job.posterId) === String(id)) {
            return next({ message: 'You cannot apply to your own job', statusCode: 400 });
        }

        const alreadyApplied = await applyJobModel.findOne({ applicantId: id, jobId });

        if (alreadyApplied) {
            return next({ message: 'You have already applied for this job', statusCode: 409 });
        }

        const cvUpload = await cloudinary.uploader.upload(cvFiles[0].path, {
            folder: 'Ridify/applyJob',
            resource_type: 'auto'
        });

        const coverLetterUpload = await cloudinary.uploader.upload(coverLetterFiles[0].path, {
            folder: 'Ridify/applyJob',
            resource_type: 'auto'
        });

        const application = await applyJobModel.create({
            applicantId: id,
            jobId: job._id,
            fullname,
            email,
            description,
            cv: cvUpload.secure_url,
            cvPublicId: cvUpload.public_id,
            coverLetter: coverLetterUpload.secure_url,
            coverLetterPublicId: coverLetterUpload.public_id
        });

        const applicant = await userModel.findById(id).select('fullName').lean();

        if (!applicant) {
            return next({ message: 'User not found', statusCode: 404 });
        }

        try {
            const admins = await userModel
                .find({ role: "admin" })
                .select("_id")
                .lean();

            const notifications = [
                {
                    recipient: job.posterId,
                    sender: id,
                    title: "New Application Request",
                    message: `${applicant.fullName} applied for your job: ${job.jobTitle}`,
                    type: "application",
                    idType: "applicationId",
                    id: application._id
                },

                {
                    recipient: id,
                    sender: job.posterId,
                    title: "Application Submitted",
                    message: `Your application for ${job.jobTitle} was submitted successfully.`,
                    type: "application",
                    idType: "applicationId",
                    id: application._id
                },

                ...admins
                    .filter(admin => String(admin._id) !== String(id))
                    .map(admin => ({
                        recipient: admin._id,
                        sender: id,
                        title: "New Job Application",
                        message: `${applicant.fullName} applied for the job: ${job.jobTitle}`,
                        type: "job",
                        idType: "jobId",
                        id: job._id
                    }))
            ];


            await createNotification.insertMany(
                notifications,
                { ordered: false }
            );

        } catch (notifyError) {
            console.error(
                "Failed to create application notifications:",
                notifyError.message
            );
        }

        return res.status(201).json({
            message: 'Job applied successfully',
            data: {
                _id: application._id,
                applicantId: application.applicantId,
                jobId: application.jobId,
                fullname: application.fullname,
                email: application.email,
                description: application.description,
                cv: application.cv,
                coverLetter: application.coverLetter,
                createdAt: application.createdAt
            }
        });
    } catch (error) {
        if (error.code === 11000) {
            return next({ message: 'You have already applied for this job', statusCode: 409 });
        }
        return next({ message: error.message, statusCode: 500 });
    } finally {
        removeTempFiles(tempFiles);
    }
};

exports.getJobsByApplicant = async (req, res, next) => {
    try{
        const { id } = req.user;

    if (!mongoose.isValidObjectId(id)) {
        return next({
            message: 'User not authenticated',
            statusCode: 401
        })
    }

    const applications = await applyJobModel
            .find({ applicantId: id })
            .select('-cvPublicId -coverLetterPublicId')
            .sort({ createdAt: -1 })
            .lean();
    
    return res.status(200).json({
            message: applications.length ? 'Applications retrieved successfully' : 'No applications to display',
            count: applications.length,
            data: applications
        });

}catch (error){
        return next({
            message: error.message,
            statusCode: 500
        })
    }
}

exports.getJobByJobId = async (req, res, next) => {
    try {
        const { id } = req.user;

        if (!id || !mongoose.Types.ObjectId.isValid(id)) {
            return next({ message: 'User not authenticated', statusCode: 401 });
        }

        const { jobId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(jobId)) {
            return next({ message: 'Input a valid job ID', statusCode: 400 });
        }

        const job = await postJobModel
            .findOne({ _id: jobId, isDeleted: { $ne: true }})
            .select("posterId jobTitle aboutJob description qualification experience status image imagePublicId")
            .lean();

            if (!job) {
                return next({ message: 'Job not found', statusCode: 404 });
            }

        const posterUser = await userModel
    .findById(job.posterId)
    .select('fullName image role')
    .lean();

          return res.status(200).json({
            message: "Job retrieved successfully",
            data: {
                job,
                poster: posterUser
            }
        });

            } catch (error) {
                return next({ message: error.message, statusCode: 500 });
            }
        };

exports.getSingleApplication = async (req, res, next) => {
    try {
        const { id } = req.user;

        if (!id || !mongoose.Types.ObjectId.isValid(id)) {
            return next({ message: 'User not authenticated', statusCode: 401 });
        }

        const { applicationId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(applicationId)) {
            return next({ message: 'Input a valid application ID', statusCode: 400 });
        }

        const application = await applyJobModel
            .findById({_id: applicationId})
            .select('-cvPublicId -coverLetterPublicId')
            .lean();

        if (!application) {
            return next({ message: 'Application not found', statusCode: 404 });
        }

        const job = await postJobModel
            .findById(application.jobId)
            .select('posterId jobTitle')
            .lean();

        const isApplicant = String(application.applicantId) === String(id);
        const isPoster = String(job.posterId) === String(id);

        if (!isApplicant && !isPoster) {
            return next({ message: 'Application not found', statusCode: 404 });
        }

        return res.status(200).json({
            message: 'Application retrieved successfully',
            data: {
                ...application,
                jobTitle: job ? job.jobTitle : null
            }
        });
    } catch (error) {
        return next({ message: error.message, statusCode: 500 });
    }
};

exports.getJobs = async (req, res, next) => {
    try {
        const { id } = req.user;

        if (!id || !mongoose.Types.ObjectId.isValid(id)) {
            return next({ message: 'User not authenticated', statusCode: 401 });
        }

        const page = Math.max(parseInt(req.query.page) || 1, 1);
        const limit = Math.min(parseInt(req.query.limit) || 20, 50);
        const skip = (page - 1) * limit;

        const filter = { isDeleted: { $ne: true } };

        const [jobs, total] = await Promise.all([
        postJobModel
            .find(filter)
            .select('posterId jobTitle aboutJob image imagePublicId status createdAt')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .lean(),
        postJobModel.countDocuments(filter)
        ]);

        return res.status(200).json({
        message: jobs.length ? 'Jobs retrieved successfully' : 'No jobs to display',
        count: jobs.length,
        total,
        page,
        totalPages: Math.ceil(total / limit),
        data: jobs
        });
    }catch (error) {
        return next({
            message: error.message,
            statusCode: 500
        })
    }
}