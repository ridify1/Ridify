const express = require('express');
const router = express.Router();
const upload = require('../middleware/multer');
const { authenticate } = require('../middleware/auth');
const { rentalKyc, getRentalKyc, postRentals, updateRental, getAllRentalsByOwner, getRentalById, getAllRentals, deleteRental} = require('../controller/rentalKyc');

/**
 * @swagger
 * tags:
 *   name: Rental Owner KYC and Rental Upload
 *   description: Rental management and authentication
 */

/**
 * @swagger
 * /api/v1/rental/rentalKyc:
 *   post:
 *     tags:
 *       - Rental Owner KYC and Rental Upload
 *     summary: Submit rental owner KYC
 *     description: Submits KYC details with an identification image and a selfie for the authenticated user. Only users with the owner role can submit, and each user can submit once. The submission starts as unverified until it is reviewed. After a successful submission, all admins are notified; if the notification fails, the submission still succeeds. This route is protected and needs a valid access token in the Authorization header.
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required:
 *               - fullLegalName
 *               - phoneNumber
 *               - email
 *               - cityOrLocation
 *               - yearsInBusiness
 *               - availability
 *               - aboutYourWork
 *               - identification
 *               - selfie
 *             properties:
 *               fullLegalName:
 *                 type: string
 *                 example: Jane Doe
 *               phoneNumber:
 *                 type: string
 *                 example: "+2348012345678"
 *               email:
 *                 type: string
 *                 example: jane.doe@example.com
 *                 description: Must contain an @ and a dot
 *               cityOrLocation:
 *                 type: string
 *                 example: Ikeja, Lagos
 *               yearsInBusiness:
 *                 type: integer
 *                 example: 5
 *               availability:
 *                 type: string
 *                 example: available
 *               aboutYourWork:
 *                 type: string
 *                 example: I rent out cars and equipment for events and short trips across Lagos
 *               identification:
 *                 type: string
 *                 format: binary
 *                 description: Identification image (e.g. national ID, passport). Only the first file is saved.
 *               selfie:
 *                 type: string
 *                 format: binary
 *                 description: Selfie image. Only the first file is saved.
 *     responses:
 *       201:
 *         description: Rental KYC submitted successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Rental KYC submitted successfully
 *                 data:
 *                   type: object
 *                   properties:
 *                     _id:
 *                       type: string
 *                       example: 6ab3d5e6a675b9e38dc41900
 *                     rentalOwnerId:
 *                       type: string
 *                       example: 6ab0f2ffa675b9e38dc41623
 *                     fullLegalName:
 *                       type: string
 *                       example: Jane Doe
 *                     phoneNumber:
 *                       type: string
 *                       example: "+2348012345678"
 *                     email:
 *                       type: string
 *                       example: jane.doe@example.com
 *                     cityOrLocation:
 *                       type: string
 *                       example: Ikeja, Lagos
 *                     yearsInBusiness:
 *                       type: integer
 *                       example: 5
 *                     availability:
 *                       type: string
 *                       example: available
 *                     aboutYourWork:
 *                       type: string
 *                       example: I rent out cars and equipment for events and short trips across Lagos
 *                     identification:
 *                       type: string
 *                       example: https://res.cloudinary.com/demo/image/upload/Ridify/rentalKyc/id.jpg
 *                     identificationPublicId:
 *                       type: string
 *                       example: Ridify/rentalKyc/id
 *                     selfie:
 *                       type: string
 *                       example: https://res.cloudinary.com/demo/image/upload/Ridify/rentalKyc/selfie.jpg
 *                     selfiePublicId:
 *                       type: string
 *                       example: Ridify/rentalKyc/selfie
 *                     kycVerified:
 *                       type: boolean
 *                       example: false
 *                     createdAt:
 *                       type: string
 *                       format: date-time
 *                       example: 2026-12-05T10:15:30.000Z
 *                     updatedAt:
 *                       type: string
 *                       format: date-time
 *                       example: 2026-12-05T10:15:30.000Z
 *       400:
 *         description: KYC already submitted (pending or verified), a required field is missing, the email is invalid, or the identification or selfie image is missing
 *       401:
 *         description: User not authenticated or token is missing or invalid
 *       403:
 *         description: Only rental owners can submit KYC
 *       404:
 *         description: User not found
 *       500:
 *         description: Internal server error
 */

router.post('/rentalKyc', authenticate, upload.fields([ { name: 'identification', maxCount: 1 },{ name: 'selfie', maxCount: 1 } ]), rentalKyc);

/**
 * @swagger
 * /api/v1/rental/getKyc:
 *   get:
 *     tags:
 *       - Rental Owner KYC and Rental Upload
 *     summary: Get my rental owner KYC
 *     description: Retrieves the KYC submission that belongs to the authenticated user. The user is identified from the access token, so a user can only ever see their own KYC. The response includes the verification status (kycVerified). This route is protected and needs a valid access token in the Authorization header.
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: KYC found for this user
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: KYC found for this user
 *                 data:
 *                   type: object
 *                   properties:
 *                     _id:
 *                       type: string
 *                       example: 6ab3d5e6a675b9e38dc41900
 *                     rentalOwnerId:
 *                       type: string
 *                       example: 6ab0f2ffa675b9e38dc41623
 *                     fullLegalName:
 *                       type: string
 *                       example: Jane Doe
 *                     phoneNumber:
 *                       type: string
 *                       example: "+2348012345678"
 *                     email:
 *                       type: string
 *                       example: jane.doe@example.com
 *                     cityOrLocation:
 *                       type: string
 *                       example: Ikeja, Lagos
 *                     yearsInBusiness:
 *                       type: integer
 *                       example: 5
 *                     availability:
 *                       type: string
 *                       example: available
 *                     aboutYourWork:
 *                       type: string
 *                       example: I rent out cars and equipment for events and short trips across Lagos
 *                     identification:
 *                       type: string
 *                       example: https://res.cloudinary.com/demo/image/upload/Ridify/rentalKyc/id.jpg
 *                     identificationPublicId:
 *                       type: string
 *                       example: Ridify/rentalKyc/id
 *                     selfie:
 *                       type: string
 *                       example: https://res.cloudinary.com/demo/image/upload/Ridify/rentalKyc/selfie.jpg
 *                     selfiePublicId:
 *                       type: string
 *                       example: Ridify/rentalKyc/selfie
 *                     kycVerified:
 *                       type: boolean
 *                       example: false
 *                       description: Whether an admin has verified the KYC
 *                     createdAt:
 *                       type: string
 *                       format: date-time
 *                       example: 2026-12-05T10:15:30.000Z
 *                     updatedAt:
 *                       type: string
 *                       format: date-time
 *                       example: 2026-12-05T10:15:30.000Z
 *       401:
 *         description: User not authenticated or token is missing or invalid
 *       404:
 *         description: KYC not found for this user
 *       500:
 *         description: Internal server error
 */

router.get('/getKyc', authenticate, getRentalKyc);

/**
 * @swagger
 * /api/v1/rental/postRental:
 *   post:
 *     tags:
 *       - Rental Owner KYC and Rental Upload
 *     summary: Post an item for rent
 *     description: Creates a new rental listing for the authenticated user, with up to 5 item photos and an optional video. Only users with the owner role who have a verified KYC can post. Price and deposit can include commas (for example 2,000,000). The availableFrom date must be earlier than availableUntil, and neither can be in the past. After a successful post, all rental users and admins are notified; if the notification fails, the listing is still created. This route is protected and needs a valid access token in the Authorization header.
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required:
 *               - itemName
 *               - category
 *               - description
 *               - location
 *               - rentalPrice
 *               - pricingDuration
 *               - refundableSecurityDeposit
 *               - availableFrom
 *               - availableUntil
 *               - itemCondition
 *               - availableFor
 *               - paymentRequirement
 *               - itemPhotos
 *             properties:
 *               itemName:
 *                 type: string
 *                 example: Canon EOS R6 Camera
 *               category:
 *                 type: string
 *                 enum:
 *                   - Electronics
 *                   - Furniture
 *                   - Vehicles
 *                   - Tools
 *                   - SportsEquipment
 *                   - Appliances
 *                   - Clothing
 *                   - Books
 *                   - Other
 *                 example: Electronics
 *               description:
 *                 type: string
 *                 example: Full-frame mirrorless camera with 24-105mm lens, two batteries and a carrying case
 *               location:
 *                 type: string
 *                 example: Ikeja, Lagos
 *               rentalPrice:
 *                 type: number
 *                 example: 25000
 *                 description: Price per pricing duration. Must be greater than 0. Commas are allowed.
 *               pricingDuration:
 *                 type: string
 *                 enum:
 *                   - hourly
 *                   - daily
 *                   - weekly
 *                   - monthly
 *                   - yearly
 *                 example: daily
 *               refundableSecurityDeposit:
 *                 type: number
 *                 example: 100000
 *                 description: Deposit returned to the renter after the item is returned. Must be greater than 0. Commas are allowed.
 *               availableFrom:
 *                 type: string
 *                 format: date-time
 *                 example: 2026-12-20T09:00:00.000Z
 *                 description: Must be earlier than availableUntil and not in the past
 *               availableUntil:
 *                 type: string
 *                 format: date-time
 *                 example: 2027-01-20T18:00:00.000Z
 *                 description: Must be later than availableFrom and not in the past
 *               itemCondition:
 *                 type: string
 *                 enum:
 *                   - new
 *                   - likeNew
 *                   - good
 *                   - fair
 *                   - poor
 *                   - excellent
 *                 example: likeNew
 *               availableFor:
 *                 type: string
 *                 enum:
 *                   - pickup
 *                   - delivery
 *                 example: pickup
 *               paymentRequirement:
 *                 type: string
 *                 enum:
 *                   - fullPaymentUpfront
 *                   - partialPaymentUpfront
 *                   - paymentAtPickup
 *                   - paymentAtDelivery
 *                 example: partialPaymentUpfront
 *               rentalRequirements:
 *                 type: string
 *                 example: Valid ID and proof of address required
 *                 description: Optional. What the renter must provide.
 *               rentalTerms:
 *                 type: string
 *                 example: Item must be returned in the same condition. Late returns are charged per extra day.
 *                 description: Optional. Terms and conditions of the rental.
 *               itemPhotos:
 *                 type: array
 *                 maxItems: 5
 *                 items:
 *                   type: string
 *                   format: binary
 *                 description: Item photos. At least one is required, up to 5.
 *               video:
 *                 type: string
 *                 format: binary
 *                 description: Optional. One video of the item.
 *     responses:
 *       201:
 *         description: Rental posted successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Rental posted successfully
 *                 data:
 *                   type: object
 *                   properties:
 *                     _id:
 *                       type: string
 *                       example: 6ab4e6f7a675b9e38dc41a00
 *                     rentalOwnerId:
 *                       type: string
 *                       example: 6ab0f2ffa675b9e38dc41623
 *                     itemName:
 *                       type: string
 *                       example: Canon EOS R6 Camera
 *                     category:
 *                       type: string
 *                       example: Electronics
 *                     description:
 *                       type: string
 *                       example: Full-frame mirrorless camera with 24-105mm lens, two batteries and a carrying case
 *                     location:
 *                       type: string
 *                       example: Ikeja, Lagos
 *                     rentalPrice:
 *                       type: number
 *                       example: 25000
 *                     pricingDuration:
 *                       type: string
 *                       example: daily
 *                     refundableSecurityDeposit:
 *                       type: number
 *                       example: 100000
 *                     availableFrom:
 *                       type: string
 *                       format: date-time
 *                       example: 2026-12-20T09:00:00.000Z
 *                     availableUntil:
 *                       type: string
 *                       format: date-time
 *                       example: 2027-01-20T18:00:00.000Z
 *                     itemCondition:
 *                       type: string
 *                       example: likeNew
 *                     availableFor:
 *                       type: string
 *                       example: pickup
 *                     paymentRequirement:
 *                       type: string
 *                       example: partialPaymentUpfront
 *                     rentalRequirements:
 *                       type: string
 *                       example: Valid ID and proof of address required
 *                     rentalTerms:
 *                       type: string
 *                       example: Item must be returned in the same condition. Late returns are charged per extra day.
 *                     itemPhotos:
 *                       type: array
 *                       items:
 *                         type: string
 *                       example:
 *                         - https://res.cloudinary.com/demo/image/upload/Ridify/RentalUpload/photo1.jpg
 *                         - https://res.cloudinary.com/demo/image/upload/Ridify/RentalUpload/photo2.jpg
 *                     itemPhotosPublicId:
 *                       type: array
 *                       items:
 *                         type: string
 *                       example:
 *                         - Ridify/RentalUpload/photo1
 *                         - Ridify/RentalUpload/photo2
 *                     video:
 *                       type: string
 *                       example: https://res.cloudinary.com/demo/video/upload/Ridify/RentalUpload/demo.mp4
 *                       description: Only present if a video was uploaded
 *                     videoPublicId:
 *                       type: string
 *                       example: Ridify/RentalUpload/demo
 *                       description: Only present if a video was uploaded
 *                     createdAt:
 *                       type: string
 *                       format: date-time
 *                       example: 2026-12-09T10:15:30.000Z
 *                     updatedAt:
 *                       type: string
 *                       format: date-time
 *                       example: 2026-12-09T10:15:30.000Z
 *       400:
 *         description: A required field is missing, the price or deposit is not a valid number, the category, duration, condition, availability option or payment requirement is invalid, no item photo was uploaded, or the dates are invalid
 *       401:
 *         description: User not authenticated or token is missing or invalid
 *       403:
 *         description: KYC is not verified, or the user is not allowed to post rentals
 *       404:
 *         description: User not found
 *       500:
 *         description: Internal server error
 */

router.post('/postRental', authenticate, upload.fields([{ name: 'itemPhotos', maxCount: 5 }, { name: 'video', maxCount: 1 }]), postRentals)

/**
 * @swagger
 * /api/v1/rental/updateRental/{rentalId}:
 *   put:
 *     tags:
 *       - Rental Owner KYC and Rental Upload
 *     summary: Update a rental listing
 *     description: Updates an existing rental listing. Only the owner of the listing or an admin can update it, and the caller must have a verified KYC. All body fields are optional, and only the fields you send are changed. Empty values are ignored. If new item photos are uploaded, they replace all existing photos, and if a new video is uploaded, it replaces the existing video. The old files are deleted from the image host after the update succeeds. Price can include commas (for example 25,000). After a successful update, all rental users and admins are notified; if the notification fails, the update still succeeds. This route is protected and needs a valid access token in the Authorization header.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: rentalId
 *         required: true
 *         schema:
 *           type: string
 *         example: 6ab4e6f7a675b9e38dc41a00
 *         description: The ID of the rental listing to update. Must be a valid 24-character MongoDB ObjectId.
 *     requestBody:
 *       required: false
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               itemName:
 *                 type: string
 *                 example: Canon EOS R6 Camera
 *               category:
 *                 type: string
 *                 enum:
 *                   - Electronics
 *                   - Furniture
 *                   - Vehicles
 *                   - Tools
 *                   - SportsEquipment
 *                   - Appliances
 *                   - Clothing
 *                   - Books
 *                   - Other
 *                 example: Electronics
 *               description:
 *                 type: string
 *                 example: Full-frame mirrorless camera with 24-105mm lens, two batteries and a carrying case
 *               location:
 *                 type: string
 *                 example: Ikeja, Lagos
 *               rentalPrice:
 *                 type: number
 *                 example: 30000
 *                 description: Optional. Price per pricing duration. Must be greater than 0. Commas are allowed.
 *               pricingDuration:
 *                 type: string
 *                 enum:
 *                   - hourly
 *                   - daily
 *                   - weekly
 *                   - monthly
 *                   - yearly
 *                 example: daily
 *               refundableSecurityDeposit:
 *                 type: number
 *                 example: 100000
 *               availableFrom:
 *                 type: string
 *                 format: date-time
 *                 example: 2026-12-20T09:00:00.000Z
 *               availableUntil:
 *                 type: string
 *                 format: date-time
 *                 example: 2027-01-20T18:00:00.000Z
 *               itemCondition:
 *                 type: string
 *                 enum:
 *                   - new
 *                   - likeNew
 *                   - good
 *                   - fair
 *                   - poor
 *                   - excellent
 *                 example: likeNew
 *               availableFor:
 *                 type: string
 *                 enum:
 *                   - pickup
 *                   - delivery
 *                 example: pickup
 *               paymentRequirement:
 *                 type: string
 *                 enum:
 *                   - fullPaymentUpfront
 *                   - partialPaymentUpfront
 *                   - paymentAtPickup
 *                   - paymentAtDelivery
 *                 example: partialPaymentUpfront
 *               rentalRequirements:
 *                 type: string
 *                 example: Valid ID and proof of address required
 *               rentalTerms:
 *                 type: string
 *                 example: Item must be returned in the same condition. Late returns are charged per extra day.
 *               itemPhotos:
 *                 type: array
 *                 maxItems: 5
 *                 items:
 *                   type: string
 *                   format: binary
 *                 description: Optional. Up to 5 photos. If sent, they replace all existing photos.
 *               video:
 *                 type: string
 *                 format: binary
 *                 description: Optional. One video. If sent, it replaces the existing video.
 *     responses:
 *       200:
 *         description: Rental updated successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Rental updated successfully
 *                 data:
 *                   type: object
 *                   properties:
 *                     _id:
 *                       type: string
 *                       example: 6ab4e6f7a675b9e38dc41a00
 *                     rentalOwnerId:
 *                       type: string
 *                       example: 6ab0f2ffa675b9e38dc41623
 *                     itemName:
 *                       type: string
 *                       example: Canon EOS R6 Camera
 *                     category:
 *                       type: string
 *                       example: Electronics
 *                     description:
 *                       type: string
 *                       example: Full-frame mirrorless camera with 24-105mm lens, two batteries and a carrying case
 *                     location:
 *                       type: string
 *                       example: Ikeja, Lagos
 *                     rentalPrice:
 *                       type: number
 *                       example: 30000
 *                     pricingDuration:
 *                       type: string
 *                       example: daily
 *                     refundableSecurityDeposit:
 *                       type: number
 *                       example: 100000
 *                     availableFrom:
 *                       type: string
 *                       format: date-time
 *                       example: 2026-12-20T09:00:00.000Z
 *                     availableUntil:
 *                       type: string
 *                       format: date-time
 *                       example: 2027-01-20T18:00:00.000Z
 *                     itemCondition:
 *                       type: string
 *                       example: likeNew
 *                     availableFor:
 *                       type: string
 *                       example: pickup
 *                     paymentRequirement:
 *                       type: string
 *                       example: partialPaymentUpfront
 *                     rentalRequirements:
 *                       type: string
 *                       example: Valid ID and proof of address required
 *                     rentalTerms:
 *                       type: string
 *                       example: Item must be returned in the same condition. Late returns are charged per extra day.
 *                     itemPhotos:
 *                       type: array
 *                       items:
 *                         type: string
 *                       example:
 *                         - https://res.cloudinary.com/demo/image/upload/Ridify/RentalUpload/photo1.jpg
 *                         - https://res.cloudinary.com/demo/image/upload/Ridify/RentalUpload/photo2.jpg
 *                     itemPhotosPublicId:
 *                       type: array
 *                       items:
 *                         type: string
 *                       example:
 *                         - Ridify/RentalUpload/photo1
 *                         - Ridify/RentalUpload/photo2
 *                     video:
 *                       type: string
 *                       example: https://res.cloudinary.com/demo/video/upload/Ridify/RentalUpload/demo.mp4
 *                       description: Only present if the listing has a video
 *                     videoPublicId:
 *                       type: string
 *                       example: Ridify/RentalUpload/demo
 *                       description: Only present if the listing has a video
 *                     createdAt:
 *                       type: string
 *                       format: date-time
 *                       example: 2026-12-09T10:15:30.000Z
 *                     updatedAt:
 *                       type: string
 *                       format: date-time
 *                       example: 2026-12-09T11:40:12.000Z
 *       400:
 *         description: Invalid rental ID, or the rental price is not a valid number
 *       401:
 *         description: User not authenticated or token is missing or invalid
 *       403:
 *         description: You are not the owner of the listing and not an admin, or KYC is not verified
 *       404:
 *         description: Rental or user not found
 *       500:
 *         description: Failed to update rental, or internal server error
 */

router.put('/updateRental/:rentalId', authenticate, upload.fields([{ name: 'itemPhotos', maxCount: 5 }, { name: 'video', maxCount: 1 }]), updateRental)

/**
 * @swagger
 * /api/v1/rental/ownerRentals/{rentalOwnerId}:
 *   get:
 *     tags:
 *       - Rental Owner KYC and Rental Upload
 *     summary: Get all rentals posted by a specific owner (paginated)
 *     description: Retrieves the rental listings posted by the owner whose ID is given in the path, in pages. Each rental includes its full details. Any authenticated user can call this route, and the owner does not have to be the logged-in user. Use the page and limit query parameters to move through the results. If the owner has no rentals, a 404 error is returned instead of an empty list. This route is protected and needs a valid access token in the Authorization header.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: rentalOwnerId
 *         required: true
 *         schema:
 *           type: string
 *         example: 6ab0f2ffa675b9e38dc41623
 *         description: The ID of the rental owner whose listings you want. Must be a valid 24-character MongoDB ObjectId.
 *       - in: query
 *         name: page
 *         required: false
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 1
 *         example: 1
 *         description: Optional. The page number to return. Values below 1 or invalid values fall back to 1.
 *       - in: query
 *         name: limit
 *         required: false
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 50
 *           default: 20
 *         example: 20
 *         description: Optional. Number of rentals per page. Defaults to 20 and is capped at 50.
 *     responses:
 *       200:
 *         description: Rentals found for this user
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Rentals found for this user
 *                 count:
 *                   type: integer
 *                   example: 20
 *                   description: Number of rentals returned on this page
 *                 total:
 *                   type: integer
 *                   example: 35
 *                   description: Total number of rentals across all pages
 *                 page:
 *                   type: integer
 *                   example: 1
 *                   description: The current page number
 *                 totalPages:
 *                   type: integer
 *                   example: 2
 *                   description: Total number of pages for the given limit
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       _id:
 *                         type: string
 *                         example: 6ab4e6f7a675b9e38dc41a00
 *                       rentalOwnerId:
 *                         type: string
 *                         example: 6ab0f2ffa675b9e38dc41623
 *                       itemName:
 *                         type: string
 *                         example: Canon EOS R6 Camera
 *                       category:
 *                         type: string
 *                         example: Electronics
 *                       description:
 *                         type: string
 *                         example: Full-frame mirrorless camera with 24-105mm lens, two batteries and a carrying case
 *                       location:
 *                         type: string
 *                         example: Ikeja, Lagos
 *                       rentalPrice:
 *                         type: number
 *                         example: 25000
 *                       pricingDuration:
 *                         type: string
 *                         example: daily
 *                       refundableSecurityDeposit:
 *                         type: number
 *                         example: 100000
 *                       availableFrom:
 *                         type: string
 *                         format: date-time
 *                         example: 2026-12-20T09:00:00.000Z
 *                       availableUntil:
 *                         type: string
 *                         format: date-time
 *                         example: 2027-01-20T18:00:00.000Z
 *                       itemCondition:
 *                         type: string
 *                         example: likeNew
 *                       availableFor:
 *                         type: string
 *                         example: pickup
 *                       paymentRequirement:
 *                         type: string
 *                         example: partialPaymentUpfront
 *                       rentalRequirements:
 *                         type: string
 *                         example: Valid ID and proof of address required
 *                       rentalTerms:
 *                         type: string
 *                         example: Item must be returned in the same condition. Late returns are charged per extra day.
 *                       itemPhotos:
 *                         type: array
 *                         items:
 *                           type: string
 *                         example:
 *                           - https://res.cloudinary.com/demo/image/upload/Ridify/RentalUpload/photo1.jpg
 *                           - https://res.cloudinary.com/demo/image/upload/Ridify/RentalUpload/photo2.jpg
 *                       itemPhotosPublicId:
 *                         type: array
 *                         items:
 *                           type: string
 *                         example:
 *                           - Ridify/RentalUpload/photo1
 *                           - Ridify/RentalUpload/photo2
 *                       video:
 *                         type: string
 *                         example: https://res.cloudinary.com/demo/video/upload/Ridify/RentalUpload/demo.mp4
 *                         description: Only present if the listing has a video
 *                       videoPublicId:
 *                         type: string
 *                         example: Ridify/RentalUpload/demo
 *                         description: Only present if the listing has a video
 *                       createdAt:
 *                         type: string
 *                         format: date-time
 *                         example: 2026-12-09T10:15:30.000Z
 *                       updatedAt:
 *                         type: string
 *                         format: date-time
 *                         example: 2026-12-09T10:15:30.000Z
 *       400:
 *         description: rentalOwnerId is missing or is not a valid ID
 *       401:
 *         description: User not authenticated or token is missing or invalid
 *       404:
 *         description: No rentals found for this user
 *       500:
 *         description: Internal server error
 */

router.get('/ownerRentals/:rentalOwnerId', authenticate, getAllRentalsByOwner);

/**
 * @swagger
 * /api/v1/rental/rental/{rentalId}:
 *   get:
 *     tags:
 *       - Rental Owner KYC and Rental Upload
 *     summary: Get a single rental listing
 *     description: Retrieves the full details of one rental listing by its ID. Any authenticated user can call this route, and the listing does not have to belong to the logged-in user. This route is protected and needs a valid access token in the Authorization header.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: rentalId
 *         required: true
 *         schema:
 *           type: string
 *         example: 6ab4e6f7a675b9e38dc41a00
 *         description: The ID of the rental listing. Must be a valid 24-character MongoDB ObjectId.
 *     responses:
 *       200:
 *         description: Rental found
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Rental found
 *                 data:
 *                   type: object
 *                   properties:
 *                     _id:
 *                       type: string
 *                       example: 6ab4e6f7a675b9e38dc41a00
 *                     rentalOwnerId:
 *                       type: string
 *                       example: 6ab0f2ffa675b9e38dc41623
 *                     itemName:
 *                       type: string
 *                       example: Canon EOS R6 Camera
 *                     category:
 *                       type: string
 *                       example: Electronics
 *                     description:
 *                       type: string
 *                       example: Full-frame mirrorless camera with 24-105mm lens, two batteries and a carrying case
 *                     location:
 *                       type: string
 *                       example: Ikeja, Lagos
 *                     rentalPrice:
 *                       type: number
 *                       example: 25000
 *                     pricingDuration:
 *                       type: string
 *                       example: daily
 *                     refundableSecurityDeposit:
 *                       type: number
 *                       example: 100000
 *                     availableFrom:
 *                       type: string
 *                       format: date-time
 *                       example: 2026-12-20T09:00:00.000Z
 *                     availableUntil:
 *                       type: string
 *                       format: date-time
 *                       example: 2027-01-20T18:00:00.000Z
 *                     itemCondition:
 *                       type: string
 *                       example: likeNew
 *                     availableFor:
 *                       type: string
 *                       example: pickup
 *                     paymentRequirement:
 *                       type: string
 *                       example: partialPaymentUpfront
 *                     rentalRequirements:
 *                       type: string
 *                       example: Valid ID and proof of address required
 *                     rentalTerms:
 *                       type: string
 *                       example: Item must be returned in the same condition. Late returns are charged per extra day.
 *                     itemPhotos:
 *                       type: array
 *                       items:
 *                         type: string
 *                       example:
 *                         - https://res.cloudinary.com/demo/image/upload/Ridify/RentalUpload/photo1.jpg
 *                         - https://res.cloudinary.com/demo/image/upload/Ridify/RentalUpload/photo2.jpg
 *                     itemPhotosPublicId:
 *                       type: array
 *                       items:
 *                         type: string
 *                       example:
 *                         - Ridify/RentalUpload/photo1
 *                         - Ridify/RentalUpload/photo2
 *                     video:
 *                       type: string
 *                       example: https://res.cloudinary.com/demo/video/upload/Ridify/RentalUpload/demo.mp4
 *                       description: Only present if the listing has a video
 *                     videoPublicId:
 *                       type: string
 *                       example: Ridify/RentalUpload/demo
 *                       description: Only present if the listing has a video
 *                     createdAt:
 *                       type: string
 *                       format: date-time
 *                       example: 2026-12-09T10:15:30.000Z
 *                     updatedAt:
 *                       type: string
 *                       format: date-time
 *                       example: 2026-12-09T10:15:30.000Z
 *       400:
 *         description: rentalId is missing or is not a valid ID
 *       401:
 *         description: User not authenticated or token is missing or invalid
 *       404:
 *         description: Rental not found
 *       500:
 *         description: Internal server error
 */

router.get('/rental/:id', authenticate, getRentalById);

/**
 * @swagger
 * /api/v1/rental/allRentals:
 *   get:
 *     tags:
 *       - Rental Owner KYC and Rental Upload
 *     summary: Get all rentals (paginated)
 *     description: Retrieves rental listings posted by all owners, in pages. Each rental includes its full details. Use the page and limit query parameters to move through the results. If there are no rentals, a 404 error is returned instead of an empty list. This route is protected and needs a valid access token in the Authorization header.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         required: false
 *         schema:
 *           type: integer
 *           minimum: 1
 *           default: 1
 *         example: 1
 *         description: Optional. The page number to return. Values below 1 or invalid values fall back to 1.
 *       - in: query
 *         name: limit
 *         required: false
 *         schema:
 *           type: integer
 *           minimum: 1
 *           maximum: 50
 *           default: 20
 *         example: 20
 *         description: Optional. Number of rentals per page. Defaults to 20 and is capped at 50.
 *     responses:
 *       200:
 *         description: Rentals retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: All rentals found
 *                 count:
 *                   type: integer
 *                   example: 20
 *                   description: Number of rentals returned on this page
 *                 total:
 *                   type: integer
 *                   example: 135
 *                   description: Total number of rentals across all pages
 *                 page:
 *                   type: integer
 *                   example: 1
 *                   description: The current page number
 *                 totalPages:
 *                   type: integer
 *                   example: 7
 *                   description: Total number of pages for the given limit
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       _id:
 *                         type: string
 *                         example: 6ab4e6f7a675b9e38dc41a00
 *                       rentalOwnerId:
 *                         type: string
 *                         example: 6ab0f2ffa675b9e38dc41623
 *                       itemName:
 *                         type: string
 *                         example: Canon EOS R6 Camera
 *                       category:
 *                         type: string
 *                         example: Electronics
 *                       description:
 *                         type: string
 *                         example: Full-frame mirrorless camera with 24-105mm lens, two batteries and a carrying case
 *                       location:
 *                         type: string
 *                         example: Ikeja, Lagos
 *                       rentalPrice:
 *                         type: number
 *                         example: 25000
 *                       pricingDuration:
 *                         type: string
 *                         example: daily
 *                       refundableSecurityDeposit:
 *                         type: number
 *                         example: 100000
 *                       availableFrom:
 *                         type: string
 *                         format: date-time
 *                         example: 2026-12-20T09:00:00.000Z
 *                       availableUntil:
 *                         type: string
 *                         format: date-time
 *                         example: 2027-01-20T18:00:00.000Z
 *                       itemCondition:
 *                         type: string
 *                         example: likeNew
 *                       availableFor:
 *                         type: string
 *                         example: pickup
 *                       paymentRequirement:
 *                         type: string
 *                         example: partialPaymentUpfront
 *                       rentalRequirements:
 *                         type: string
 *                         example: Valid ID and proof of address required
 *                       rentalTerms:
 *                         type: string
 *                         example: Item must be returned in the same condition. Late returns are charged per extra day.
 *                       itemPhotos:
 *                         type: array
 *                         items:
 *                           type: string
 *                         example:
 *                           - https://res.cloudinary.com/demo/image/upload/Ridify/RentalUpload/photo1.jpg
 *                           - https://res.cloudinary.com/demo/image/upload/Ridify/RentalUpload/photo2.jpg
 *                       itemPhotosPublicId:
 *                         type: array
 *                         items:
 *                           type: string
 *                         example:
 *                           - Ridify/RentalUpload/photo1
 *                           - Ridify/RentalUpload/photo2
 *                       video:
 *                         type: string
 *                         example: https://res.cloudinary.com/demo/video/upload/Ridify/RentalUpload/demo.mp4
 *                         description: Only present if the listing has a video
 *                       videoPublicId:
 *                         type: string
 *                         example: Ridify/RentalUpload/demo
 *                         description: Only present if the listing has a video
 *                       createdAt:
 *                         type: string
 *                         format: date-time
 *                         example: 2026-12-09T10:15:30.000Z
 *                       updatedAt:
 *                         type: string
 *                         format: date-time
 *                         example: 2026-12-09T10:15:30.000Z
 *       401:
 *         description: User not authenticated or token is missing or invalid
 *       404:
 *         description: No rentals found
 *       500:
 *         description: Internal server error
 */

router.get('/allRentals', authenticate, getAllRentals);

/**
 * @swagger
 * /api/v1/rental/delete/{rentalId}:
 *   delete:
 *     tags:
 *       - Rental Owner KYC and Rental Upload
 *     summary: Delete a rental listing
 *     description: Soft-deletes a rental listing by marking it as deleted. The record and its media files are kept in the database and on the image host. Only the owner of the listing can delete it. After a successful delete, all rental users and admins are notified; if the notification fails, the delete still succeeds. This route is protected and needs a valid access token in the Authorization header.
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: rentalId
 *         required: true
 *         schema:
 *           type: string
 *         example: 6ab4e6f7a675b9e38dc41a00
 *         description: The ID of the rental listing to delete. Must be a valid 24-character MongoDB ObjectId.
 *     responses:
 *       200:
 *         description: Rental deleted successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                   example: Rental deleted successfully
 *       400:
 *         description: rentalId is missing or is not a valid ID
 *       401:
 *         description: User not authenticated or token is missing or invalid
 *       403:
 *         description: You are not the owner of this listing
 *       404:
 *         description: Rental not found
 *       500:
 *         description: Internal server error
 */

router.delete('/delete/:rentalId', authenticate, deleteRental);

module.exports = router;