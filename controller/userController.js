const userModel = require('../model/user');
const serviceModel = require('../model/service');
require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose')
const bcrypt = require('bcrypt');
const { sendBrevoEmail } = require("../utils/brevo");
const {
  signUpTemplate,
  googlechangePasswordTemplate,
  resetPasswordTemplate,
  resetPasswordSuccessfulTemplate,
  changePasswordSuccessfulTemplate,
} = require("../utils/emailTemplate");
const sendMail = require("../utils/nodemailer");
const otpGenerator = require("otp-generator");
const jwt = require("jsonwebtoken");
const redisClient = require("../config/redis");
const cloudinary = require("../config/cloudinary");
const fs = require("fs");
const passport = require("passport");
const crypto = require("crypto");
const appleSignin = require('apple-signin-auth');
const {
    generateAccessToken,
    generateRefreshToken,
    REFRESH_TTL_SECONDS
} = require('../utils/token');

const generateOtp = () => otpGenerator.generate(6, {
    digits: true,
      upperCaseAlphabets: false,
      lowerCaseAlphabets: false,
      specialChars: false
});
const { createNotification } = require("../services/notificationService");

exports.appleLogin = async (req, res, next) => {
    try {
        const identityToken = String(req.body?.identityToken || '').trim();
        const fullName = String(req.body?.fullName || '').trim();
        const nonce = req.body?.nonce ? String(req.body.nonce) : undefined;

        if (!identityToken) {
            return next({ message: 'identityToken is required', statusCode: 400 });
        }

        let payload;
        try {
            payload = await appleSignin.verifyIdToken(identityToken, {
                audience: process.env.APPLE_CLIENT_ID,
                nonce,
                ignoreExpiration: false
            });
        } catch (err) {
            return next({ message: 'Invalid Apple token', statusCode: 401 });
        }

        const appleId = payload.sub;
        const email = payload.email ? payload.email.toLowerCase() : undefined;
        const emailVerified = payload.email_verified === true || payload.email_verified === 'true';

        let user = await userModel.findOne({ appleId });

        if (!user && email && emailVerified) {
            user = await userModel.findOne({ email });
            if (user) {
                user.appleId = appleId;
                user.isVerified = true;
                await user.save();
            }
        }

        if (!user) {
            try {
                user = await userModel.create({
                    appleId,
                    email,
                    fullName: fullName || 'Apple User',
                    isVerified: true,
                    authProvider: 'apple'
                });
            } catch (createError) {
                if (createError.code !== 11000) throw createError;
                user = await userModel.findOne({ appleId });   
            }
        }

        if (user.lockUntil && user.lockUntil > Date.now()) {
            const minutes = Math.ceil((user.lockUntil - Date.now()) / 60000);
            return next({
                message: `Account locked. Try again in ${minutes} minute(s)`,
                statusCode: 403
            });
        }

        const accessToken = generateAccessToken(user);
        const refreshToken = generateRefreshToken(user);

        await redisClient.set(`refresh_${user._id}`, refreshToken, { EX: REFRESH_TTL_SECONDS });

        res.cookie('refreshToken', refreshToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'strict',
            maxAge: REFRESH_TTL_SECONDS * 1000
        });

        return res.status(200).json({
            message: 'Login successful',
            accessToken,
            data: {
                _id: user._id,
                fullName: user.fullName,
                email: user.email,
                role: user.role,
                searchingFor: user.searchingFor
            }
        });
    } catch (error) {
        return next({ message: error.message, statusCode: 500 });
    }
};

const GoogleStrategy = require("passport-google-oauth20").Strategy;
console.log('redirectUrl:', process.env.userCallback)
passport.use(
  "google-user",
  new GoogleStrategy(
    {
      clientID: process.env.clientId,
      clientSecret: process.env.clientSecret,
      callbackURL: process.env.userCallback,
      passReqToCallback: true,
    },
    async function (request, googleAccessToken, googleRefreshToken, profile, done) {
      try{
        const email = profile._json.email?.toLowerCase();

        if (!email || !profile._json.email_verified) {
            return done(null, false);
        }

        let user = await userModel.findOne({ email });
        let isNewUser = false;
        let generatedPassword;

        if (!user) {

            generatedPassword = crypto.randomBytes(32).toString("hex");

            user = await userModel.create({
                fullName: profile.displayName,
                email,
                password: generatedPassword,
                isVerified: true,
            });

            isNewUser = true;
        }

        if (isNewUser) {
            try {
                const emailOptions = {
                    email: user.email,
                    subject: "Welcome to Ridify",
                    html: googlechangePasswordTemplate(user.fullName, generatedPassword),
                    };

                if (process.env.NODE_ENV === "production") {
                    await sendBrevoEmail(emailOptions);
                    } else {
                    await sendMail(emailOptions);
                    }
            }catch (mailError){
                console.error("Welcome email failed:", mailError.message);
            }
        }

        const accessToken = generateAccessToken(user);
        const refreshToken = generateRefreshToken(user);

        await redisClient.set(
        `refresh_${user._id}`,
        refreshToken,
        {
            EX: REFRESH_TTL_SECONDS
        }
    );

        return done(null, { user, accessToken, refreshToken, });
      }catch(error){
        return done(error)
      }
    },
  ),
);

passport.serializeUser((token, done) => {
  return done(null, token);
});

passport.deserializeUser((token, done) => {
  return done(null, token);
});

exports.createUser = async (req, res, next) => {
    try {
        const {fullName, email, phoneNumber, password } = req.body;

        const emailExist = await userModel.findOne({email: email.toLowerCase()});

        if(emailExist && emailExist.isDeleted !== false){
            return res.status(400).json({
                message: `User with email ${email} was deleted. Please contact support for assistance.`
            })
        }

        if (emailExist && emailExist.isDeleted !== true) {
            return res.status(400).json({
                message: `User with email ${email} already exist`
            })
        }
        
        const checkPhone = await userModel.findOne({phoneNumber});

        if (checkPhone) {
            return res.status(400).json({
                message: `${phoneNumber} already in Use`
            })
        }

        const nameCheck = fullName.split(' ')

        if (nameCheck.length < 2) {
            return res.status(400).json({
                message: 'Input a valid fullName'
            })
        }

        const OTP = generateOtp();

        const expiresAt = new Date(Date.now() + 10 * 60000);

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        const user = {
            fullName,
            email: email.toLowerCase(),
            phoneNumber,
            password: hashedPassword,
            otp: OTP,
            otpExpiresAt: expiresAt,
        }

        const emailOptions = {
            email: user.email,
            subject: "Welcome to Ridify",
            html: signUpTemplate(user.fullName, OTP),
        };

        await sendBrevoEmail(emailOptions);

        await userModel.create(user);

        const data = {
            fullName: user.fullName,
            email: user.email,
            phoneNumber: user.phoneNumber
        };

        try {
    const admins = await userModel.find({ role: 'admin' }).select('_id').lean();

    if (admins.length) {
        await notificationModel.insertMany(
            admins.map((a) => ({
                recipient: a._id,
                sender: newUser._id,
                title: 'New User Registration',
                message: `${newUser.fullName} just registered.`,
                type: 'user',
                idType: 'userId',
                id: newUser._id
            }))
        );
    }
} catch (notifyError) {
    console.error('Failed to create registration notification:', notifyError.message);
}

        res.status(201).json({
            message: 'User created successfully',
            data
        });
    } catch (error) {
       return next({
        message: error.message,
        statusCode: 500
       }) 
    }
};

exports.verifyEmail = async (req, res, next) => {
    try {
        const {email, otp} = req.body;

        const user = await userModel.findOne({email: email.toLowerCase()})

        if (!user) {
            return res.status(404).json({
                message: `User with email ${email} not found`
            })
        }

        if(new Date() > user.otpExpiresAt || user.otp !== otp) {
            return res.status(400).json({
                message: 'Invalid OTP'
            })
        }

        user.isVerified = true;
        user.otp = null;
        user.otpExpiresAt = null;

        await user.save();

        res.status(200).json({
            message: 'Email verified successfully'
        })
    }catch (error) {
        return next({
            message: error.message,
            statusCode: 500
        })
    }
};

exports.resendOtp = async (req, res, next) => {
    try {
        const {email} = req.body;

        const user = await userModel.findOne({ email: email.toLowerCase()})

        if (!user) {
            return res.status(404).json({
                message: `User with email ${email} not found`
            })
        }

        const otp = generateOtp();

        const expiresAt = new Date(Date.now() + 10 * 60000);

    user.otp = otp;
    user.otpExpiresAt = expiresAt;

    await user.save();

    const data = {
        fullName: user.fullName,
        email: user.email,
        phoneNumber: user.phoneNumber
    };

    const emailOptions = {
        email: user.email,
        subject: "Resend OTP",
        html: resetPasswordTemplate(user.fullName, otp),
    }

    await sendBrevoEmail(emailOptions);

    res.status(200).json({
        message: 'Please check your email to verify your account',
        data
    })

    }catch (error) {
        return next({
            message: error.message,
            statusCode: 500
        })
    }
};

exports.forgotPassword = async (req, res, next) => {
    try {
        const {email} = req.body;

        const user = await userModel.findOne({ email: email.toLowerCase()});

        if (!user) {
            return res.status(404).json({
                message: `User with email ${email} not found`
            })
        }

        const otp = generateOtp();

        const expiresAt = new Date(Date.now() + 10 * 60000);

        user.otp = otp;
        user.otpExpiresAt = expiresAt;

        await user.save();

        const emailOptions = {
            email: user.email,
            subject: "Reset Password",
            html: resetPasswordTemplate(user.fullName, otp),
        }

        await sendBrevoEmail(emailOptions);
        res.status(200).json({
            message: 'Please check your email to reset your password'
        })

    }catch (error) {
        return next({
            message: error.message,
            statusCode: 500
        })
    }
}

exports.resetPassword = async (req, res, next) => {
    try {
        const {email, otp, newPassword} = req.body;

        const user = await userModel.findOne({ email: email.toLowerCase()});

        if (!user) {
            return res.status(404).json({
                message: `User with email ${email} not found`
            })
        }

        if(new Date() > user.otpExpiresAt || user.otp !== otp) {
            return res.status(400).json({
                message: 'Invalid OTP'
            })
        }

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(newPassword, salt);

        user.password = hashedPassword;
        user.otp = null;
        user.otpExpiresAt = null;

        await user.save();

        const emailOptions = {
            email: user.email,
            subject: "Password Reset Successful",
            html: resetPasswordSuccessfulTemplate(user.fullName, OTP),
        }

        await sendBrevoEmail(emailOptions);

        res.status(200).json({
            message: 'Password reset successful'
        })
    } catch (error){
        return next({
            message: error.message,
            statusCode: 500
        })
    }
};

exports.login = async (req, res, next) => {
    try {
        const {emailOrPhoneNumber, password} = req.body;

        const identifier = emailOrPhoneNumber?.trim();

if (!identifier || !password) {
    return next({
        message: "Email or phone number and password are required",
        statusCode: 400
    });

    console.log("identifier:", identifier)
}

const query = identifier.includes('@')
    ? { email: identifier.toLowerCase() }
    : { phoneNumber: identifier };

const user = await userModel.findOne(query);

const invalid = () =>
            next({ message: 'Invalid credentials', statusCode: 401 });

        if (!user) return invalid();

        if (user.lockUntil && user.lockUntil > Date.now()) {
            const minutes = Math.ceil((user.lockUntil - Date.now()) / 60000);
      return next({
        message: `Account locked. Try again in ${minutes} minute(s).`,
        statusCode: 403,
      });
    }

        const checkPasssword = await bcrypt.compare(password, user.password);

        if (!checkPasssword) {
            const updated = await userModel.findByIdAndUpdate(
        user._id,
        { $inc: { loginAttempts: 1 } },
        { new: true }
    )
      if (updated.loginAttempts >= 5) {
        await userModel.findByIdAndUpdate(user._id, {
            lockUntil: new Date(Date.now() + 30 * 60 * 1000),
            loginAttempts: 0
        });

      }
      return invalid();
        }

        if (user.isVerified !== true) {
      return next({
        message: "Please verify your email before logging in",
        statusCode: 400,
      });
    }

        if (user.loginAttempts > 0 || user.lockUntil) {
            await userModel.findByIdAndUpdate(user._id, {
                loginAttempts: 0,
                lockUntil: null
            });
        }

    if(user.isDeleted !== false){
        return next({
        message: "User does not exist",
        statusCode: 400,
      });
    }

        const accessToken = generateAccessToken(user);
const refreshToken = generateRefreshToken(user);

await redisClient.set(`refresh_${user._id}`, refreshToken, { EX: REFRESH_TTL_SECONDS });

res.cookie('refreshToken', refreshToken, {
    httpOnly: true,                                  
    secure: process.env.NODE_ENV === 'production',   
    sameSite: 'strict',
    maxAge: REFRESH_TTL_SECONDS * 1000
});

const { password: _pw, loginAttempts, lockUntil, ...safeUser } = user.toObject();

return res.status(200).json({
    message: 'Login successful',
    accessToken,
    refreshToken, 
    data: safeUser
});
    } catch (error) {
        return next({
            message: error.message,
            statusCode: 500
        })
    }
}

exports.refresh = async (req, res, next) => {
    try {
        const token = req.cookies?.refreshToken || req.body?.refreshToken;

        console.log('cookie header:', req.headers.cookie);   // what the server actually received
        console.log('token present?', Boolean(token));
        if (!token) {
            return res.status(401).json({ message: 'No refresh token' });
        }
        console.log('secret set?', Boolean(process.env.JWT_REFRESH_SECRET));
console.log('token parts:', token.split('.').length);   // should be 3
console.log(jwt.decode(token));                          // shows the payload and exp

        let decoded;
        try {
            decoded = jwt.verify(token, process.env.JWT_REFRESH_SECRET);
        } catch (err) {
            return res.status(401).json({ message: 'Invalid or expired refresh token' });
        }

        console.log('secret set?', Boolean(process.env.JWT_REFRESH_SECRET));
console.log('token parts:', token.split('.').length);   // should be 3
console.log(jwt.decode(token));                          // shows the payload and exp

        const stored = await redisClient.get(`refresh_${decoded.id}`);
        if (!stored || stored !== token) {
            return res.status(401).json({ message: 'Refresh token revoked' });
        }

        const user = await userModel.findById(decoded.id);
        if (!user) {
            return res.status(401).json({ message: 'User not found' });
        }

        const newAccessToken = generateAccessToken(user);
        const newRefreshToken = generateRefreshToken(user);

        await redisClient.set(`refresh_${user._id}`, newRefreshToken, { EX: REFRESH_TTL_SECONDS });

        res.cookie('refreshToken', newRefreshToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'strict',
            maxAge: REFRESH_TTL_SECONDS * 1000
        });

        return res.status(200).json({ accessToken: newAccessToken });
    } catch (error) {
        return next({ message: error.message, statusCode: 500 });
    }
};

exports.changePassword = async (req, res, next) => {
    try {
        const {id} = req.user;

        if (!id) {
            return res.status(401).json({
                message: 'Unauthorized'
            })
        }

        const checkUser = await userModel.findById(id);

        if (!checkUser) {
            return next({
                statusCode: 404,
                message: 'User not found'
            })
        }

        const { password, newPassword, confirmPassword } = req.body;

        const checkPass = await bcrypt.compare(password, checkUser.password);

        if (!checkPass) {
            return res.status(400).json({
                message: 'Invalid Credentials'
            })
        }

        if (newPassword !== confirmPassword) {
            return res.status(400).json({
                message: 'Password does not match'
            })
        }

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(newPassword, salt);

        checkUser.password = hashedPassword;

        await checkUser.save();

        const emailOptions = {
            email: checkUser.email,
            subject: "Password Changed Successfully",
            html: changePasswordSuccessfulTemplate(checkUser.fullName),
        }

        await sendBrevoEmail(emailOptions);

        res.status(200).json({
            message: 'Password Changed Successfully'
        })
    } catch (error) {
        return next({
            message: error.message,
            statusCode: 500
        })
    }
};

const SEARCHING_ROLES = ['findAHome', 'findWork', 'rental'];

exports.WhatAreYouLOokingFor = async (req, res, next) => {
    try {
        const { id } = req.user;

        if (!id) {
            return res.status(401).json({
                message: 'Unauthorized'
            })
        }

        const checkUser = await userModel.findById(id);

        if (!checkUser) {
            return next({
                message: "User not found",
                statusCode: 404
            })
        }

        const { searchingFor } = req.body;

        if (!searchingFor || !SEARCHING_ROLES.includes(searchingFor)) {
            return next({
                    message: `What are you looking for is required and must be one of: ${SEARCHING_ROLES.join(', ')}`,
                    statusCode: 400
                });
        }

        const updatedUser = await userModel.findByIdAndUpdate(
            id,
            { searchingFor },
            { new: true }
        );

        if (!updatedUser) {
            return next({ message: 'User not found', statusCode: 404 });
        }

        return res.status(200).json({
            message: 'Selected successfully',
            searchingFor: updatedUser.searchingFor
        });

    } catch (error) {
       return next({
        message: error.message,
        statusCode: 500
       }) 
    }
}                    

const HOME_ROLES = ['tenant', 'landlord', 'agent', 'realtor'];   
const JOB_ROLES = ['jobSeeker', 'hr', 'artisan', 'artisanEmployer'];   
const RENTAL_ROLES = ['rentalUser', 'owner'];

exports.selectRole = async (req, res, next) => {
    try {
        const { id } = req.user;

        if (!id) {
            return next({ message: 'User not authenticated', statusCode: 401 });
        }

        const user = await userModel.findById(id);
        if (!user) {
            return next({ message: 'User not found', statusCode: 404 });
        }

        let update;

        if (user.searchingFor === 'findAHome') {
            const { roleForHome } = req.body;

            if (!roleForHome || !HOME_ROLES.includes(roleForHome)) {
                return next({
                    message: `roleForHome is required and must be one of: ${HOME_ROLES.join(', ')}`,
                    statusCode: 400
                });
            }

            update = {
                roleForHome,
                roleForJob: null,
                categoryForArtisan: null,
                role: roleForHome
            };
        } else if (user.searchingFor === 'findWork') {
            const { roleForJob, categoryForArtisan } = req.body;

            if (!roleForJob || !JOB_ROLES.includes(roleForJob)) {
                return next({
                    message: `Role For Job is required and must be one of: ${JOB_ROLES.join(', ')}`,
                    statusCode: 400
                });
            }

            if (roleForJob === 'artisan' && !categoryForArtisan) {
                return next({ message: 'Category For Artisan is required for artisans', statusCode: 400 });
            }

            update = {
                roleForJob,
                roleForHome: null,
                categoryForArtisan: roleForJob === 'artisan' ? categoryForArtisan : null,
                role: roleForJob === 'artisan' ? categoryForArtisan : roleForJob
            };
        } else if (user.searchingFor === 'rental') {
            const { roleForRental } = req.body;

            if (!roleForRental || !RENTAL_ROLES.includes(roleForRental)) {
                return next({
                    message: `role For Rental is required and must be one of: ${RENTAL_ROLES.join(', ')}`,
                    statusCode: 400
                });
            }

            update = {
                roleForRental,
                roleForHome: null,
                roleForJob: null,
                categoryForArtisan: null,
                role: roleForRental
            };
        } else {
            return next({ message: 'Invalid or missing searchingFor value', statusCode: 400 });
        }

        const updated = await userModel.findByIdAndUpdate(id, update, {
            new: true,
            runValidators: true
        });

        return res.status(200).json({
            message: 'Role selected successfully',
            data: {
                _id: updated._id,
                fullName: updated.fullName,
                email: updated.email,
                searchingFor: updated.searchingFor,
                role: updated.role,
                roleForHome: updated.roleForHome,
                roleForJob: updated.roleForJob,
                roleForRental: updated.roleForRental,
                categoryForArtisan: updated.categoryForArtisan
            }
        });
    } catch (error) {
        return next({ message: error.message, statusCode: 500 });
    }
};

exports.updateUser = async (req, res, next) => {
    try {
        const { id } = req.user;

        if (!id || !mongoose.Types.ObjectId.isValid(id)) {
            return res.status(401).json({ message: 'Unauthorised' });
        }

        const checkUser = await userModel.findById(id);

        if (!checkUser) {
            return res.status(404).json({ message: 'User not found' });
        }

        const data = {};

        if (req.body.fullName !== undefined) {
            const fullName = req.body.fullName.trim().replace(/\s+/g, ' ');
            const parts = fullName.split(' ');

            if (parts.length < 2) {
                return res.status(400).json({ message: 'Input a valid fullName' });
            }
            data.fullName = fullName;
        }

        console.log("Current directory:", process.cwd());
console.log("File:", req.file);

        if (req.file) {
            console.log("Path:", req.file.path);
    console.log("Exists:", fs.existsSync(req.file.path));
            try {
                const result = await cloudinary.uploader.upload(req.file.path);
                data.image = result.secure_url;
                data.imagePublicId = result.public_id;

                if (checkUser.imagePublicId) {
                    await cloudinary.uploader.destroy(checkUser.imagePublicId);
                }
            } finally {
                if (fs.existsSync(req.file.path)) {
                    fs.unlinkSync(req.file.path);
                }
            }
        }

        if (Object.keys(data).length === 0) {
            return res.status(400).json({ message: 'Nothing to update' });
        }

        const updatedUser = await userModel
            .findByIdAndUpdate(id, data, { new: true })
            .select('-password');

        await createNotification({
    recipient: checkUser._id,
    sender: req.user.id,
    title: "Updated Profile",
    message: `${req.user.fullName} updated their profile.`,
    type: "user",
    idType: "userId",
    id: checkUser._id
});

        return res.status(200).json({
            message: `${checkUser.role} updated successfully`,
            data: updatedUser
        });
    } catch (error) {
        return next({ message: error.message, statusCode: 500 });
    }
};

exports.getUser = async (req, res, next) => {
    try {
        const { id } = req.user;
        const { userId } = req.params;

        if (!id || !mongoose.Types.ObjectId.isValid(id)) {
            return next({ message: 'Unauthorised', statusCode: 401 });
        }

        if (!mongoose.Types.ObjectId.isValid(userId)) {
            return next({ message: 'Invalid user ID', statusCode: 400 });
        }

        const isOwner = String(id) === String(userId);

        if (!isOwner) {
            const requester = await userModel.findById(id).select('role').lean();
            if (!requester || requester.role !== 'admin') {
                return next({ message: 'Access denied', statusCode: 403 });
            }
        }

        const user = await userModel
            .findById(userId)
            .select('fullName email phoneNumber role image searchingFor')
            .lean();

        if (!user) {
            return next({ message: 'User not found', statusCode: 404 });
        }

        return res.status(200).json({
            message: 'User profile retrieved successfully',
            data: user
        });
    } catch (error) {
        return next({ message: error.message, statusCode: 500 });
    }
};

exports.logout = async (req, res, next) => {
    try {
        res.clearCookie('refreshToken', {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'strict'
        });

        await redisClient.del(`refresh_${req.user.id}`);

        return res.status(200).json({ message: 'Logged out' });
    } catch (error) {
        return next({ message: error.message, statusCode: 500 });
    }
};

exports.getAuthenticatedUser = async (req, res, next) => {

    try {

        const { id } = req.user;

        if (!id || !mongoose.Types.ObjectId.isValid(id)) {
            return next({
                message: "Unauthorized",
                statusCode: 401
            });
        }

        const user = await userModel
            .findById(id)
            .select('fullName email phoneNumber role searchingFor roleForHome roleForJob roleForRental categoryForArtisan isVerified createdAt')
            .lean();

        if (!user) {
            return next({
                message: "User not found",
                statusCode: 404
            });
        }

        return res.status(200).json({
            message: "User retrieved successfully",
            data: user
        });

    } catch (error) {

        return next({
            message: error.message,
            statusCode: 500
        });

    }

};
