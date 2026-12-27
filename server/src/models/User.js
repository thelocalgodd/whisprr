const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    password: {
      type: String,
      required: true,
      minlength: 6,
    },
    isAnonymous: {
      type: Boolean,
      default: true,
    },
    role: {
      type: String,
      enum: ["user", "counselor", "admin"],
      default: "user",
    },
    counselorInfo: {
      isVerified: {
        type: Boolean,
        default: false,
      },
      verificationStatus: {
        type: String,
        enum: ["pending", "approved", "rejected", "not_submitted"],
        default: "not_submitted",
      },
      verificationDocuments: [
        {
          type: String,
        },
      ],
      specializations: [
        {
          type: String,
        },
      ],
      certifications: [
        {
          name: String,
          issuer: String,
          dateObtained: Date,
          documentUrl: String,
        },
      ],
      availabilityStatus: {
        type: Boolean,
        default: true,
      },
      rating: {
        type: Number,
        default: 0,
        min: 0,
        max: 5,
      },
      totalSessions: {
        type: Number,
        default: 0,
      },
    },
    profile: {
      displayName: String,
      bio: String,
      avatar: String,
      pronouns: String,
      timezone: String,
      languages: [String],
    },
    privacy: {
      showOnlineStatus: {
        type: Boolean,
        default: true,
      },
      allowDirectMessages: {
        type: Boolean,
        default: true,
      },
      blockList: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
        },
      ],
    },
    status: {
      isOnline: {
        type: Boolean,
        default: false,
      },
      lastSeen: Date,
      currentSession: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Session",
      },
    },
    security: {
      // Increased to make all earlier access tokens invalid.
      tokenVersion: {
        type: Number,
        default: 0,
      },
      loginAttempts: {
        type: Number,
        default: 0,
      },
      lockUntil: Date,
      sessions: [
        {
          tokenHash: String,
          createdAt: {
            type: Date,
            default: Date.now,
          },
        },
      ],
    },
    notifications: {
      inApp: {
        type: Boolean,
        default: true,
      },
      email: {
        type: Boolean,
        default: true,
      },
      push: {
        type: Boolean,
        default: true,
      },
      sms: {
        type: Boolean,
        default: false,
      },
    },
    notificationPreferences: {
      inApp: {
        type: Boolean,
        default: true,
      },
      email: {
        type: Boolean,
        default: true,
      },
      push: {
        type: Boolean,
        default: false,
      },
    },
    reports: [
      {
        reportedBy: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
        },
        reason: String,
        description: String,
        status: {
          type: String,
          enum: ["pending", "reviewed", "resolved"],
          default: "pending",
        },
        createdAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],
    subscription: {
      type: {
        type: String,
        enum: ["free", "premium", "professional"],
        default: "free",
      },
      startDate: Date,
      endDate: Date,
      autoRenew: {
        type: Boolean,
        default: false,
      },
    },
    statistics: {
      totalMessages: {
        type: Number,
        default: 0,
      },
      totalGroupsJoined: {
        type: Number,
        default: 0,
      },
      totalSessionsAttended: {
        type: Number,
        default: 0,
      },
      helpfulVotes: {
        type: Number,
        default: 0,
      },
    },
    preferences: {
      theme: {
        type: String,
        enum: ["light", "dark", "auto"],
        default: "auto",
      },
      language: {
        type: String,
        default: "en",
      },
      fontSize: {
        type: String,
        enum: ["small", "medium", "large"],
        default: "medium",
      },
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
    updatedAt: {
      type: Date,
      default: Date.now,
    },
    deletedAt: Date,
    isActive: {
      type: Boolean,
      default: true,
    },
    isBanned: {
      type: Boolean,
      default: false,
    },
    banReason: String,
    banExpiresAt: Date,
  },
  {
    timestamps: true,
  }
);

userSchema.index({
  "counselorInfo.isVerified": 1,
  "counselorInfo.availabilityStatus": 1,
});
userSchema.index({ createdAt: -1 });
userSchema.index({ "status.isOnline": 1 });
userSchema.index({ role: 1 });

userSchema.virtual("isAccountLocked").get(function () {
  return !!(this.security.lockUntil && this.security.lockUntil > Date.now());
});

userSchema.pre("save", async function () {
  if (!this.isModified("password")) return;
  this.password = await bcrypt.hash(this.password, 10);
});

userSchema.methods.toJSON = function () {
  const obj = this.toObject();
  delete obj.password;
  delete obj.security;
  // A user must not learn who reported them. The admin route adds the list.
  delete obj.reports;
  delete obj.__v;
  return obj;
};

userSchema.methods.comparePassword = async function (candidatePassword) {
  if (!this.password) return false;
  return await bcrypt.compare(candidatePassword, this.password);
};

userSchema.methods.incrementLoginAttempts = function () {
  if (this.security.lockUntil && this.security.lockUntil < Date.now()) {
    return this.updateOne({
      $set: { "security.loginAttempts": 1 },
      $unset: { "security.lockUntil": 1 },
    });
  }

  const updates = { $inc: { "security.loginAttempts": 1 } };
  const maxAttempts = 5;
  const lockTime = 2 * 60 * 60 * 1000;

  if (this.security.loginAttempts + 1 >= maxAttempts && !this.isAccountLocked) {
    updates.$set = { "security.lockUntil": Date.now() + lockTime };
  }

  return this.updateOne(updates);
};

userSchema.methods.resetLoginAttempts = function () {
  return this.updateOne({
    $set: { "security.loginAttempts": 0 },
    $unset: { "security.lockUntil": 1 },
  });
};

const User = mongoose.model("User", userSchema);

module.exports = User;
