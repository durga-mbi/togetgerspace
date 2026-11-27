import mongoose, { Document, Schema } from 'mongoose';

export type CoupleStatus = 'pending' | 'active' | 'ended';

export interface ICouple extends Document {
  _id: mongoose.Types.ObjectId;
  userOne: mongoose.Types.ObjectId;
  userTwo: mongoose.Types.ObjectId;
  roomId: mongoose.Types.ObjectId;
  status: CoupleStatus;
  createdAt: Date;
  updatedAt: Date;
}

const coupleSchema = new Schema<ICouple>(
  {
    userOne: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    userTwo: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    roomId: {
      type: Schema.Types.ObjectId,
      ref: 'Room',
      required: true,
    },
    status: {
      type: String,
      enum: ['pending', 'active', 'ended'],
      default: 'active',
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
  },
);

// Index: fast lookup by either user
coupleSchema.index({ userOne: 1 });
coupleSchema.index({ userTwo: 1 });

// Virtual: check if a user is a member
coupleSchema.virtual('members').get(function () {
  return [this.userOne.toString(), this.userTwo.toString()];
});

export const Couple = mongoose.model<ICouple>('Couple', coupleSchema);
