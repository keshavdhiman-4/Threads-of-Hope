const mongoose = require("mongoose");

const donationSchema = new mongoose.Schema(
    {
        clothType: {
            type: String,
            enum: ["Men", "Women", "Kids", "Others"],
            required: true,
        },
        numberOfClothes: {
            type: Number,
            min: 1,
            required: true,
        },
        pickUpAddress: {
            type: String,
            required: true,
            trim: true,
        },
        deliveryFee: {
            type: Number,
            default: 50,
        },
        donatedAt: {
            type: Date,
            default: Date.now,
        },
    },
    { _id: false }
);

const userSchema = new mongoose.Schema({
    Username: {
        type: String,
        required: true,
        trim: true,
    },
    FirstName: {
        type: String,
        required: true,
        trim: true,
    },
    LastName: {
        type: String,
        required: true,
        trim: true,
    },
    Location: {
        type: String,
        default: "",
    },
    Donations: {
        type: Number,
        default: 0,
    },
    Rewards: {
        type: Number,
        default: 0,
    },
    Password: {
        type: String,
        required: true,
    },
    Story: {
        type: String,
        default: "",
    },
    DonationHistory: {
        type: [donationSchema],
        default: [],
    },
});

const User = mongoose.model("User", userSchema);

module.exports = User;